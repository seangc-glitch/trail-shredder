// =========================================================================
// 0. ZERO-DEPENDENCY WEBGL LIGHTING, VOLUMETRIC CLOUDS & POST-PROCESSING
// Renders an atmospheric sky + 5-octave FBM cumulus clouds behind the
// transparent 2D Canvas scene, then applies screen-space crepuscular
// god-rays, 2.5D normal rim-lighting, specular bloom, dynamic night
// headlight illumination, ACES filmic tone mapping & subtle vignette.
// Falls back cleanly to standard 2D Canvas if WebGL is unavailable.
// =========================================================================
const WebGLRenderer = {
  active: false,
  gl: null,
  displayCanvas: null,
  sceneCanvas: null,
  program: null,
  sceneTex: null,
  vbo: null,
  uniforms: {},

  _hexToVec3(hex) {
    if (!hex || typeof hex !== 'string') return [0.2, 0.3, 0.4];
    const h = hex.replace('#', '');
    if (h.length === 3) {
      return [
        parseInt(h[0] + h[0], 16) / 255,
        parseInt(h[1] + h[1], 16) / 255,
        parseInt(h[2] + h[2], 16) / 255
      ];
    }
    return [
      parseInt(h.slice(0, 2), 16) / 255,
      parseInt(h.slice(2, 4), 16) / 255,
      parseInt(h.slice(4, 6), 16) / 255
    ];
  },

  _compileShader(gl, type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.warn('WebGL shader compile error:', gl.getShaderInfoLog(sh));
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  },

  init(displayCanvas) {
    this.displayCanvas = displayCanvas;
    try {
      const glOpts = {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: false
      };
      const gl = displayCanvas.getContext('webgl', glOpts)
        || displayCanvas.getContext('experimental-webgl', glOpts);
      if (!gl) {
        console.info('[TrailShredder] WebGL context unavailable; using procedural FBM 2D fallback.');
        return false;
      }

      const vsSrc = `
        attribute vec2 aPos;
        varying vec2 vUv;
        void main() {
          vUv = aPos * 0.5 + 0.5;
          gl_Position = vec4(aPos, 0.0, 1.0);
        }
      `;

      const fsSrc = `
        precision highp float;
        varying vec2 vUv;

        uniform sampler2D uScene;
        uniform vec2 uRes;
        uniform float uTime;
        uniform float uCameraX;
        uniform float uIsNight;
        uniform float uIsWarm;
        uniform vec3 uSkyTop;
        uniform vec3 uSkyMid;
        uniform vec3 uSkyBot;
        uniform vec2 uSunUv;
        uniform vec3 uSunColor;
        uniform float uSunR;
        uniform vec2 uHeadlightUv;
        uniform vec2 uHeadlightDir;
        uniform float uHeadlightOn;

        // Hash & smooth value noise
        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float vnoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = hash21(i);
          float b = hash21(i + vec2(1.0, 0.0));
          float c = hash21(i + vec2(0.0, 1.0));
          float d = hash21(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }

        // 4-octave rotated FBM for fast, crisp cumulus clouds (GLSL ES 1.00 strict)
        float fbm(vec2 p) {
          float v = 0.0;
          float amp = 0.54;
          mat2 rot = mat2(0.80, 0.60, -0.60, 0.80);
          for (int i = 0; i < 4; i++) {
            v += amp * vnoise(p);
            p = rot * p * 2.04 + vec2(1.7, 9.2);
            amp *= 0.48;
          }
          return v;
        }

        // Volumetric cumulus cloud density at sky UV
        float cloudDensity(vec2 skyUv) {
          // Perspective foreshortening toward the horizon (vUv.y ~ 0.42..0.98)
          float elev = max(0.0, skyUv.y - 0.34);
          float persp = 1.0 / (0.28 + elev * 1.48);
          float scroll = uCameraX * 0.000042 + uTime * 0.0055;
          vec2 q = vec2((skyUv.x - 0.5) * persp * 2.2 + scroll, persp * 1.15);
          // Subtle domain warp for realistic swirling cloud puffs
          vec2 warp = vec2(fbm(q * 0.75 + vec2(3.1, 1.7)), fbm(q * 0.75 + vec2(8.3, 4.9)));
          float base = fbm(q + warp * 0.38);
          float detail = fbm(q * 2.4 - warp * 0.25);
          float raw = base * 0.76 + detail * 0.24;
          float altMask = smoothstep(0.35, 0.50, skyUv.y) * (1.0 - smoothstep(0.88, 1.02, skyUv.y));
          return smoothstep(0.45, 0.78, raw) * altMask;
        }

        // ACES filmic tone-mapping curve
        vec3 acesFilm(vec3 x) {
          return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
        }

        void main() {
          vec2 aspect = vec2(uRes.x / max(1.0, uRes.y), 1.0);
          // Canvas textures uploaded with UNPACK_FLIP_Y_WEBGL=true match vUv.y=1 at top
          vec2 uv = vUv;

          // --- 1. ATMOSPHERIC SKY GRADIENT (Rayleigh + horizon Mie haze) ---
          vec3 skyCol;
          if (uv.y > 0.45) {
            skyCol = mix(uSkyMid, uSkyTop, smoothstep(0.45, 1.0, uv.y));
          } else {
            skyCol = mix(uSkyBot, uSkyMid, smoothstep(0.0, 0.45, uv.y));
          }

          // Twinkling procedural starfield in night mode
          if (uIsNight > 0.5 && uv.y > 0.38) {
            vec2 grid = floor(uv * vec2(260.0, 150.0));
            float h = hash21(grid);
            if (h > 0.992) {
              vec2 cellUv = fract(uv * vec2(260.0, 150.0)) - 0.5;
              float dist = length(cellUv);
              float twinkle = 0.55 + 0.45 * sin(uTime * 2.2 + h * 110.0);
              float star = smoothstep(0.45, 0.05, dist) * twinkle * smoothstep(0.38, 0.62, uv.y);
              skyCol += vec3(0.92, 0.95, 1.0) * star * 0.95;
            }
          }

          // Mie forward-scattering solar corona & sun/moon disc
          vec2 toSun = (uv - uSunUv) * aspect;
          float sunDist = length(toSun);
          float corona = exp(-sunDist * 3.8) * (uIsNight > 0.5 ? 0.24 : 0.48);
          float tightGlow = exp(-sunDist * 14.0) * (uIsNight > 0.5 ? 0.35 : 0.62);
          float disc = smoothstep(uSunR * 1.18, uSunR * 0.85, sunDist);
          skyCol += uSunColor * (corona + tightGlow);
          skyCol = mix(skyCol, mix(uSunColor, vec3(1.0), 0.72), disc);

          // --- 2. SAMPLE 2D SCENE FIRST SO OPAQUE TERRAIN SKIPS EXPENSIVE CLOUD FBM ---
          vec4 fg = texture2D(uScene, uv);

          // --- 2B. VOLUMETRIC 4-OCTAVE FBM CUMULUS CLOUDS WITH SELF-SHADOWING ---
          if (uv.y > 0.34 && fg.a < 0.995) {
            float d = cloudDensity(uv);
            if (d > 0.005) {
              vec2 sunDir = normalize(uSunUv - uv + vec2(0.0001));
              float d1 = cloudDensity(uv + sunDir * 0.024);
              float d2 = cloudDensity(uv + sunDir * 0.052);
              float shadow = clamp(exp(-(d1 * 1.1 + d2 * 0.85) * 1.8), 0.16, 1.0);
              float heightLight = smoothstep(0.38, 0.78, uv.y) * 0.35 + 0.65;
              float silver = exp(-sunDist * 3.2) * (1.0 - d * 0.48) * (uIsNight > 0.5 ? 0.28 : 0.85);

              vec3 darkBase = uIsNight
                ? vec3(0.04, 0.07, 0.13)
                : mix(uSkyMid * 0.58, vec3(0.24, 0.30, 0.40), 0.45);
              vec3 litCrown = uIsNight
                ? vec3(0.32, 0.38, 0.48)
                : (uIsWarm > 0.5
                  ? mix(vec3(1.0, 0.88, 0.72), uSunColor, 0.45)
                  : vec3(0.98, 0.99, 1.0));

              vec3 cloudCol = mix(darkBase, litCrown, clamp(shadow * heightLight, 0.0, 1.0));
              cloudCol += uSunColor * silver * (uIsWarm > 0.5 ? 0.68 : 0.36);

              float cloudAlpha = clamp(d * (uIsNight > 0.5 ? 0.48 : 0.82), 0.0, 0.92);
              skyCol = mix(skyCol, cloudCol, cloudAlpha);
            }
          }

          // --- 3. COMPOSITE 2D FOREGROUND/BIKE/TERRAIN LAYER ---
          vec3 col = mix(skyCol, fg.rgb, fg.a);

          // --- 4. 2.5D SURFACE RELIEF NORMAL & DIRECTIONAL SUN RIM-LIGHTING ---
          vec2 texel = 1.0 / uRes;
          if (fg.a > 0.08) {
            float aL = texture2D(uScene, uv + vec2(-texel.x * 1.5, 0.0)).a;
            float aR = texture2D(uScene, uv + vec2( texel.x * 1.5, 0.0)).a;
            float aD = texture2D(uScene, uv + vec2(0.0, -texel.y * 1.5)).a;
            float aU = texture2D(uScene, uv + vec2(0.0,  texel.y * 1.5)).a;
            vec3 cL = texture2D(uScene, uv + vec2(-texel.x * 1.2, 0.0)).rgb;
            vec3 cR = texture2D(uScene, uv + vec2( texel.x * 1.2, 0.0)).rgb;
            vec3 cD = texture2D(uScene, uv + vec2(0.0, -texel.y * 1.2)).rgb;
            vec3 cU = texture2D(uScene, uv + vec2(0.0,  texel.y * 1.2)).rgb;
            float lumL = dot(cL, vec3(0.299, 0.587, 0.114));
            float lumR = dot(cR, vec3(0.299, 0.587, 0.114));
            float lumD = dot(cD, vec3(0.299, 0.587, 0.114));
            float lumU = dot(cU, vec3(0.299, 0.587, 0.114));

            float dx = (aR - aL) * 1.8 + (lumR - lumL) * 0.9;
            float dy = (aU - aD) * 1.8 + (lumU - lumD) * 0.9;
            vec2 edgeN = vec2(-dx, -dy);
            vec2 lightDir = normalize((uSunUv - uv) * aspect + vec2(0.0001));
            float rim = clamp(dot(edgeN, lightDir), 0.0, 1.0);
            float shade = clamp(dot(edgeN, -lightDir), 0.0, 1.0);
            col += uSunColor * rim * (uIsNight > 0.5 ? 0.07 : (uIsWarm > 0.5 ? 0.18 : 0.12)) * fg.a;
            col *= (1.0 - shade * (uIsNight > 0.5 ? 0.08 : 0.10));
          }

          // --- 5. SCREEN-SPACE CREPUSCULAR GOD-RAYS (10-tap radial march) ---
          vec2 rayStep = (uSunUv - uv) * 0.072;
          vec2 rUv = uv;
          float rayAccum = 0.0;
          float rayDecay = 1.0;
          for (int i = 0; i < 10; i++) {
            rUv += rayStep;
            vec2 clamped = clamp(rUv, 0.0, 1.0);
            float occ = 1.0 - texture2D(uScene, clamped).a;
            rayAccum += occ * rayDecay;
            rayDecay *= 0.87;
          }
          float rayStrength = (uIsNight > 0.5 ? 0.022 : (uIsWarm > 0.5 ? 0.078 : 0.044)) * exp(-sunDist * 1.8);
          col += uSunColor * (rayAccum * 0.12) * rayStrength;

          // --- 6. FAST 4-TAP SPECULAR BLOOM (Kashima, chrome, sparks, LED) ---
          vec2 bOff = texel * 3.5;
          vec3 bloom = vec3(0.0);
          vec3 b1 = texture2D(uScene, uv + vec2( bOff.x,  bOff.y)).rgb;
          vec3 b2 = texture2D(uScene, uv + vec2(-bOff.x,  bOff.y)).rgb;
          vec3 b3 = texture2D(uScene, uv + vec2( bOff.x, -bOff.y)).rgb;
          vec3 b4 = texture2D(uScene, uv + vec2(-bOff.x, -bOff.y)).rgb;
          bloom += max(b1 - 0.72, 0.0);
          bloom += max(b2 - 0.72, 0.0);
          bloom += max(b3 - 0.72, 0.0);
          bloom += max(b4 - 0.72, 0.0);
          col += bloom * 0.14;

          // --- 7. NIGHT MODE DYNAMIC GPU HEADLIGHT SPOTLIGHT ---
          if (uIsNight > 0.5 && uHeadlightOn > 0.5) {
            vec2 toPix = (uv - uHeadlightUv) * aspect;
            float d = length(toPix);
            vec2 dir = toPix / max(0.0001, d);
            float align = dot(dir, normalize(uHeadlightDir));
            float cone = smoothstep(0.76, 0.96, align);
            float atten = exp(-d * 2.15) * smoothstep(0.0, 0.02, d);
            float beamHaze = cone * atten * (1.0 - fg.a * 0.55) * 0.42;
            float surfLight = cone * atten * fg.a * 1.15;
            vec3 warmLed = vec3(1.0, 0.95, 0.76);
            // Darken unlit night scene subtly so headlight beam pops dramatically
            col = col * (0.64 + 0.36 * clamp(cone * atten * 2.2, 0.0, 1.0));
            col += warmLed * (beamHaze + surfLight * 0.45);
          }

          // --- 8. ACES FILMIC TONE MAPPING & SUBTLE VIGNETTE ---
          col = acesFilm(col * (uIsNight > 0.5 ? 1.08 : 1.05));
          vec2 vDist = (uv - 0.5) * vec2(1.18, 1.08);
          float vig = 1.0 - smoothstep(0.45, 0.98, length(vDist)) * 0.28;
          col *= vig;

          gl_FragColor = vec4(col, 1.0);
        }
      `;

      const vs = this._compileShader(gl, gl.VERTEX_SHADER, vsSrc);
      const fs = this._compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
      if (!vs || !fs) {
        // Clone a fresh display canvas so the 2D fallback can still acquire a 2D context!
        const fresh = displayCanvas.cloneNode(false);
        if (displayCanvas.parentNode) displayCanvas.parentNode.replaceChild(fresh, displayCanvas);
        this.displayCanvas = fresh;
        return false;
      }

      const prog = gl.createProgram();
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        console.warn('WebGL program link error:', gl.getProgramInfoLog(prog));
        const fresh = displayCanvas.cloneNode(false);
        if (displayCanvas.parentNode) displayCanvas.parentNode.replaceChild(fresh, displayCanvas);
        this.displayCanvas = fresh;
        return false;
      }

      this.gl = gl;
      this.program = prog;
      this.sceneCanvas = document.createElement('canvas');

      // Fullscreen quad vertex buffer
      const vbo = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, vbo);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      const aPos = gl.getAttribLocation(prog, 'aPos');
      gl.enableVertexAttribArray(aPos);
      gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
      this.vbo = vbo;

      // Scene texture updated from offscreen 2D Canvas each frame
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      this.sceneTex = tex;

      // Cache uniform locations
      const names = [
        'uScene', 'uRes', 'uTime', 'uCameraX', 'uIsNight', 'uIsWarm',
        'uSkyTop', 'uSkyMid', 'uSkyBot', 'uSunUv', 'uSunColor', 'uSunR',
        'uHeadlightUv', 'uHeadlightDir', 'uHeadlightOn'
      ];
      names.forEach((n) => {
        this.uniforms[n] = gl.getUniformLocation(prog, n);
      });

      this.active = true;
      console.info('[TrailShredder] WebGL lighting & volumetric FBM clouds active.');
      return true;
    } catch (e) {
      console.warn('WebGL unavailable, falling back to 2D Canvas:', e);
      this.active = false;
      return false;
    }
  },

  resize(viewW, viewH, dpr) {
    if (!this.active || !this.gl) return;
    const pw = Math.max(1, Math.floor(viewW * dpr));
    const ph = Math.max(1, Math.floor(viewH * dpr));
    this.displayCanvas.width = pw;
    this.displayCanvas.height = ph;
    this.sceneCanvas.width = pw;
    this.sceneCanvas.height = ph;
    this._texW = 0;
    this._texH = 0;
    this.gl.viewport(0, 0, pw, ph);
  },

  render(pal, cam, headlight, timeSec, viewW, viewH) {
    if (!this.active || !this.gl || !this.program) return;
    const gl = this.gl;
    const u = this.uniforms;

    gl.useProgram(this.program);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.sceneTex);
    const sw = this.sceneCanvas.width;
    const sh = this.sceneCanvas.height;
    if (this._texW !== sw || this._texH !== sh) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, this.sceneCanvas);
      this._texW = sw;
      this._texH = sh;
    } else {
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, this.sceneCanvas);
    }

    if (!pal._glCache) {
      pal._glCache = {
        skyTop: this._hexToVec3(pal.skyTop),
        skyMid: this._hexToVec3(pal.skyMid),
        skyBot: this._hexToVec3(pal.skyBot),
        sunColor: this._hexToVec3(pal.sunColor)
      };
    }
    const { skyTop, skyMid, skyBot, sunColor } = pal._glCache;
    const isWarm = (tuning && (tuning.timeOfDay === 'sunset' || tuning.timeOfDay === 'sunrise')) ? 1.0 : 0.0;

    gl.uniform1i(u.uScene, 0);
    gl.uniform2f(u.uRes, this.displayCanvas.width, this.displayCanvas.height);
    gl.uniform1f(u.uTime, timeSec || 0);
    gl.uniform1f(u.uCameraX, cam ? cam.x : 0);
    gl.uniform1f(u.uIsNight, pal.isNight ? 1.0 : 0.0);
    gl.uniform1f(u.uIsWarm, isWarm);
    gl.uniform3f(u.uSkyTop, skyTop[0], skyTop[1], skyTop[2]);
    gl.uniform3f(u.uSkyMid, skyMid[0], skyMid[1], skyMid[2]);
    gl.uniform3f(u.uSkyBot, skyBot[0], skyBot[1], skyBot[2]);
    gl.uniform2f(u.uSunUv, pal.sunX, 1.0 - pal.sunY);
    gl.uniform3f(u.uSunColor, sunColor[0], sunColor[1], sunColor[2]);
    gl.uniform1f(u.uSunR, (pal.sunR || 30) / Math.max(1, viewH));

    if (headlight && headlight.on) {
      gl.uniform2f(u.uHeadlightUv, headlight.u, headlight.v);
      gl.uniform2f(u.uHeadlightDir, headlight.dx, headlight.dy);
      gl.uniform1f(u.uHeadlightOn, 1.0);
    } else {
      gl.uniform2f(u.uHeadlightUv, 0.5, 0.5);
      gl.uniform2f(u.uHeadlightDir, 1.0, 0.0);
      gl.uniform1f(u.uHeadlightOn, 0.0);
    }

    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
};
