// =========================================================================
// 3B. PROCEDURAL MTB SOUND ENGINE (WEB AUDIO — DIRT, LANDINGS & AMBIENCE)
// =========================================================================
const SoundEngine = {
  ctx: null,
  enabled: true,
  masterVolume: (typeof gameSettings !== 'undefined' && typeof gameSettings.masterVolume === 'number') ? gameSettings.masterVolume : 0.85,
  menuMusicEnabled: (typeof gameSettings !== 'undefined' && typeof gameSettings.menuMusic === 'boolean') ? gameSettings.menuMusic : true,
  initialized: false,
  masterGain: null,
  noiseBuffer: null,
  dirtGain: null,
  dirtFilter: null,
  skidGain: null,
  windGain: null,
  windFilter: null,
  motorOsc1: null,
  motorOsc2: null,
  motorFilter: null,
  motorGain: null,
  squeakOsc: null,
  squeakLfo: null,
  squeakLfoGain: null,
  squeakFilter: null,
  squeakGain: null,
  windPhase: 0,
  ambientTimer: 1.4,
  gritAccum: 0,
  plankAccum: 0,
  hubAccum: 0,
  lastLandFront: 0,
  lastLandRear: 0,
  lastBottomFront: 0,
  lastBottomRear: 0,
  uiInput: null,
  musicGain: null,
  drumBus: null,
  musicDelayInput: null,
  menuMusicActive: false,
  musicTimer: null,
  musicStep: 0,

  init() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? this.masterVolume : 0;
      this.masterGain.connect(this.ctx.destination);

      // Generate 2-second brown/pink-weighted noise buffer for organic dirt & forest breeze
      const sr = this.ctx.sampleRate;
      const len = sr * 2;
      this.noiseBuffer = this.ctx.createBuffer(1, len, sr);
      const data = this.noiseBuffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0;
      for (let i = 0; i < len; i++) {
        const w = Math.random() * 2 - 1;
        b0 = 0.99765 * b0 + w * 0.099046;
        b1 = 0.96300 * b1 + w * 0.296516;
        b2 = 0.57000 * b2 + w * 1.052691;
        data[i] = (b0 + b1 + b2 + w * 0.1848) * 0.11;
      }

      // Continuous rolling tire rumble
      const dirtSrc = this.ctx.createBufferSource();
      dirtSrc.buffer = this.noiseBuffer;
      dirtSrc.loop = true;
      this.dirtFilter = this.ctx.createBiquadFilter();
      this.dirtFilter.type = 'bandpass';
      this.dirtFilter.frequency.value = 210;
      this.dirtFilter.Q.value = 0.85;
      this.dirtGain = this.ctx.createGain();
      this.dirtGain.gain.value = 0;
      dirtSrc.connect(this.dirtFilter);
      this.dirtFilter.connect(this.dirtGain);
      this.dirtGain.connect(this.masterGain);
      dirtSrc.start();

      // Braking gravel skid
      const skidSrc = this.ctx.createBufferSource();
      skidSrc.buffer = this.noiseBuffer;
      skidSrc.loop = true;
      const skidFilter = this.ctx.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1150;
      skidFilter.Q.value = 1.2;
      this.skidGain = this.ctx.createGain();
      this.skidGain.gain.value = 0;
      skidSrc.connect(skidFilter);
      skidFilter.connect(this.skidGain);
      this.skidGain.connect(this.masterGain);
      skidSrc.start();

      // Subtle forest breeze ambience
      const windSrc = this.ctx.createBufferSource();
      windSrc.buffer = this.noiseBuffer;
      windSrc.loop = true;
      this.windFilter = this.ctx.createBiquadFilter();
      this.windFilter.type = 'lowpass';
      this.windFilter.frequency.value = 220;
      this.windGain = this.ctx.createGain();
      this.windGain.gain.value = 0;
      windSrc.connect(this.windFilter);
      this.windFilter.connect(this.windGain);
      this.windGain.connect(this.masterGain);
      windSrc.start();

      // Continuous brushless 500W e-bike hub motor whine (Qlife CityOne 2.0)
      this.motorOsc1 = this.ctx.createOscillator();
      this.motorOsc1.type = 'sine';
      this.motorOsc1.frequency.value = 185;
      this.motorOsc2 = this.ctx.createOscillator();
      this.motorOsc2.type = 'triangle';
      this.motorOsc2.frequency.value = 370;
      const motorHarmGain = this.ctx.createGain();
      motorHarmGain.gain.value = 0.42;
      this.motorFilter = this.ctx.createBiquadFilter();
      this.motorFilter.type = 'bandpass';
      this.motorFilter.frequency.value = 640;
      this.motorFilter.Q.value = 1.6;
      this.motorGain = this.ctx.createGain();
      this.motorGain.gain.value = 0;
      this.motorOsc1.connect(this.motorFilter);
      this.motorOsc2.connect(motorHarmGain);
      motorHarmGain.connect(this.motorFilter);
      this.motorFilter.connect(this.motorGain);
      this.motorGain.connect(this.masterGain);
      this.motorOsc1.start();
      this.motorOsc2.start();

      // Continuous squeaking mechanical disc brake screech (Qlife CityOne 2.0 weak brakes)
      this.squeakOsc = this.ctx.createOscillator();
      this.squeakOsc.type = 'sawtooth';
      this.squeakOsc.frequency.value = 2850;
      this.squeakLfo = this.ctx.createOscillator();
      this.squeakLfo.type = 'sine';
      this.squeakLfo.frequency.value = 18;
      this.squeakLfoGain = this.ctx.createGain();
      this.squeakLfoGain.gain.value = 165;
      this.squeakLfo.connect(this.squeakLfoGain);
      this.squeakLfoGain.connect(this.squeakOsc.frequency);
      this.squeakFilter = this.ctx.createBiquadFilter();
      this.squeakFilter.type = 'bandpass';
      this.squeakFilter.frequency.value = 2950;
      this.squeakFilter.Q.value = 7.5;
      this.squeakGain = this.ctx.createGain();
      this.squeakGain.gain.value = 0;
      this.squeakOsc.connect(this.squeakFilter);
      this.squeakFilter.connect(this.squeakGain);
      this.squeakGain.connect(this.masterGain);
      this.squeakOsc.start();
      this.squeakLfo.start();

      // Dedicated feedback echo bus for UI button beeps ("bip... bip... bip...")
      this.uiInput = this.ctx.createGain();
      this.uiInput.gain.value = 1.0;
      this.uiInput.connect(this.masterGain);

      const uiDelay = this.ctx.createDelay(0.5);
      uiDelay.delayTime.value = 0.15;
      const uiEchoFilter = this.ctx.createBiquadFilter();
      uiEchoFilter.type = 'lowpass';
      uiEchoFilter.frequency.value = 2300;
      const uiFeedback = this.ctx.createGain();
      uiFeedback.gain.value = 0.42;
      const uiEchoWet = this.ctx.createGain();
      uiEchoWet.gain.value = 0.48;

      this.uiInput.connect(uiDelay);
      uiDelay.connect(uiEchoFilter);
      uiEchoFilter.connect(uiFeedback);
      uiFeedback.connect(uiDelay);
      uiEchoFilter.connect(uiEchoWet);
      uiEchoWet.connect(this.masterGain);

      // Dedicated menu music bus + glue compressor + dotted-8th ambient echo send
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0;

      // Subtle dynamics compressor so punchy louder drums sit cleanly without clipping
      const mComp = this.ctx.createDynamicsCompressor();
      mComp.threshold.value = -14;
      mComp.knee.value = 12;
      mComp.ratio.value = 4;
      mComp.attack.value = 0.004;
      mComp.release.value = 0.14;
      this.musicGain.connect(mComp);
      mComp.connect(this.masterGain);

      this.drumBus = this.ctx.createGain();
      this.drumBus.gain.value = 1.18;
      this.drumBus.connect(this.musicGain);

      this.musicDelayInput = this.ctx.createGain();
      this.musicDelayInput.gain.value = 1.0;
      const mDelay = this.ctx.createDelay(0.8);
      mDelay.delayTime.value = 0.234; // Dotted 8th feel @ 96 BPM
      const mFilter = this.ctx.createBiquadFilter();
      mFilter.type = 'lowpass';
      mFilter.frequency.value = 1950;
      const mFeedback = this.ctx.createGain();
      mFeedback.gain.value = 0.42;
      const mWet = this.ctx.createGain();
      mWet.gain.value = 0.36;
      this.musicDelayInput.connect(this.musicGain);
      this.musicDelayInput.connect(mDelay);
      mDelay.connect(mFilter);
      mFilter.connect(mFeedback);
      mFeedback.connect(mDelay);
      mFilter.connect(mWet);
      mWet.connect(this.musicGain);

      this.initialized = true;
      if (this.menuMusicActive && this.menuMusicEnabled) {
        this.startMenuMusic();
      }
    } catch (e) {}
  },

  // Metallic workshop hammer/press clank for Manual Install ramming strokes
  playMetalClank(intensity = 0.8) {
    this.init();
    if (!this.initialized || !this.enabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const p = Math.max(0.3, Math.min(1.0, intensity));
      const osc = this.ctx.createOscillator();
      const ring = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(280 + p * 80, now);
      osc.frequency.exponentialRampToValueAtTime(88, now + 0.08);
      ring.type = 'sine';
      ring.frequency.setValueAtTime(1480 + Math.random() * 240, now);
      ring.frequency.exponentialRampToValueAtTime(980, now + 0.16);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.19 * p, now + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      osc.connect(g);
      ring.connect(g);
      g.connect(this.uiInput || this.masterGain);
      osc.start(now);
      ring.start(now);
      osc.stop(now + 0.19);
      ring.stop(now + 0.19);
    } catch (e) {}
  },

  // Loud punchy steel-hammer-on-setter metallic BANG for discrete ramming blows
  playMetalBang(intensity = 1.0) {
    this.init();
    if (!this.initialized || !this.enabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const p = Math.max(0.4, Math.min(1.15, intensity));
      const dest = this.uiInput || this.masterGain;

      // 1. Heavy low-mid steel thud
      const thud = this.ctx.createOscillator();
      const thudG = this.ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(160 + Math.random() * 20, now);
      thud.frequency.exponentialRampToValueAtTime(46, now + 0.115);
      thudG.gain.setValueAtTime(0.001, now);
      thudG.gain.linearRampToValueAtTime(0.42 * p, now + 0.003);
      thudG.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      thud.connect(thudG);
      thudG.connect(dest);
      thud.start(now);
      thud.stop(now + 0.15);

      // 2. Inharmonic steel anvil ring partials
      const partials = [
        [980 + Math.random() * 60, 0.22 * p, 0.28, 'sine'],
        [1740 + Math.random() * 90, 0.14 * p, 0.24, 'triangle'],
        [2890 + Math.random() * 140, 0.09 * p, 0.19, 'sine']
      ];
      partials.forEach(([freq, amp, dur, type]) => {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.96, now + dur);
        g.gain.setValueAtTime(0.0005, now);
        g.gain.linearRampToValueAtTime(amp, now + 0.002);
        g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.connect(g);
        g.connect(dest);
        osc.start(now);
        osc.stop(now + dur + 0.02);

        // Workshop echo tap (0.095s delayed ring)
        const echo = this.ctx.createOscillator();
        const eg = this.ctx.createGain();
        echo.type = type;
        echo.frequency.setValueAtTime(freq * 0.985, now + 0.095);
        eg.gain.setValueAtTime(0.0001, now + 0.095);
        eg.gain.linearRampToValueAtTime(amp * 0.22, now + 0.099);
        eg.gain.exponentialRampToValueAtTime(0.0001, now + 0.095 + dur * 0.72);
        echo.connect(eg);
        eg.connect(dest);
        echo.start(now + 0.095);
        echo.stop(now + 0.12 + dur * 0.75);
      });

      // 3. Crisp broadband steel impact crack
      const bufLen = Math.floor(this.ctx.sampleRate * 0.055);
      const buf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufLen * 0.26));
      }
      const noise = this.ctx.createBufferSource();
      noise.buffer = buf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 2400;
      bp.Q.value = 1.6;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.32 * p, now);
      ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.052);
      noise.connect(bp);
      bp.connect(ng);
      ng.connect(dest);
      noise.start(now);
      noise.stop(now + 0.058);
    } catch (e) {}
  },

  // Crisp torque-wrench ratchet tick for Manual Install circular bolt screwing
  playRatchetClick(progress = 0.5) {
    this.init();
    if (!this.initialized || !this.enabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      const bf = 1100 + progress * 750;
      osc.frequency.setValueAtTime(bf, now);
      osc.frequency.exponentialRampToValueAtTime(bf * 0.45, now + 0.024);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.028);
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1800;
      bp.Q.value = 2.0;
      osc.connect(bp);
      bp.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.032);
    } catch (e) {}
  },

  // Crisp echoey synth beep for all menu & UI button clicks
  playUiClick(variant = 'default') {
    this.init();
    if (!this.initialized || !this.enabled || !this.ctx || !this.uiInput) return;
    try {
      const now = this.ctx.currentTime;
      const ping = (freq, tOffset, dur, vol, type = 'sine') => {
        const osc = this.ctx.createOscillator();
        const over = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        const go = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, now + tOffset);
        over.type = 'triangle';
        over.frequency.setValueAtTime(freq * 2, now + tOffset);
        go.gain.value = 0.16;

        g.gain.setValueAtTime(0.0001, now + tOffset);
        g.gain.linearRampToValueAtTime(vol, now + tOffset + 0.004);
        g.gain.exponentialRampToValueAtTime(0.0001, now + tOffset + dur);

        osc.connect(g);
        over.connect(go);
        go.connect(g);
        g.connect(this.uiInput);
        osc.start(now + tOffset);
        over.start(now + tOffset);
        osc.stop(now + tOffset + dur + 0.01);
        over.stop(now + tOffset + dur + 0.01);
      };

      if (variant === 'primary') {
        ping(660, 0.0, 0.09, 0.12);
        ping(988, 0.055, 0.12, 0.11);
      } else if (variant === 'back') {
        ping(620, 0.0, 0.075, 0.10);
        ping(465, 0.05, 0.10, 0.09);
      } else if (variant === 'tab') {
        ping(820, 0.0, 0.085, 0.095);
      } else {
        ping(740, 0.0, 0.085, 0.095);
      }
    } catch (e) {}
  },

  // Atmospheric PNW freeride / chill-electronic menu soundtrack (96 BPM, D minor, 24-bar evolving loop)
  setMenuMusicActive(active) {
    this.menuMusicActive = !!active;
    if (this.menuMusicActive && this.menuMusicEnabled) {
      if (this.initialized) this.startMenuMusic();
    } else {
      this.stopMenuMusic();
    }
  },

  startMenuMusic() {
    if (!this.initialized || !this.ctx || !this.musicGain || !this.menuMusicEnabled) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.setTargetAtTime(0.32, now, 0.28);
    if (this.musicTimer) return;

    const m2f = (m) => 440 * Math.pow(2, (m - 69) / 12);
    const drumDest = this.drumBus || this.musicGain;

    // 24-bar evolving PNW freeride arrangement (384 sixteenth steps @ 96 BPM = ~60s):
    // Bar 0 (cycle 0 only): Quick 1-bar pulse intro + crisp hi-hat/tom pickup (2.5s) -> beat slams in immediately!
    // Bars 1-4  (Section A1): Driving pocket drums + warm pads + Rhodes + plucks (Dm9 -> Bbmaj7 -> Fmaj7 -> C6/9)
    // Bars 5-8  (Section A2): Fresh chord lift & busier bassline (Dm9 -> Fmaj7 -> Bbmaj7 -> Am7/C) + micro-fill
    // Bars 9-12 (Section B1): Harmonic lift + singing synth lead 1 (Gm9 -> Dm9 -> Bbmaj7 -> Asus4/9)
    // Bars 13-16(Section B2): Soaring synth lead 2 + octave bass + shaker (Fmaj7 -> C6/9 -> Gm9 -> A7)
    // Bars 17-18(Bridge):     Atmospheric half-time groove (keeps warm kick + rim pulse, no dead silence!)
    // Bar 19    (Build):      Snare + tom build-up bar rising straight into the chorus!
    // Bars 20-23(Section C):  Peak freeride chorus with full punchy drums, bright harmony lead & bar-23 fill
    const chordsA1 = [
      [50, 57, 60, 64, 69], // Dm9
      [46, 53, 57, 62, 65], // Bbmaj7
      [41, 53, 57, 60, 64], // Fmaj7
      [48, 55, 57, 62, 64]  // C6/9
    ];
    const chordsA2 = [
      [50, 57, 60, 64, 67], // Dm11
      [41, 53, 57, 60, 64], // Fmaj7
      [46, 53, 57, 62, 65], // Bbmaj7
      [45, 52, 55, 60, 64]  // Am7
    ];
    const chordsB1 = [
      [43, 55, 58, 62, 65], // Gm9
      [50, 57, 60, 64, 69], // Dm9
      [46, 53, 57, 62, 65], // Bbmaj7
      [45, 52, 57, 62, 64]  // Asus4/9
    ];
    const chordsB2 = [
      [41, 53, 57, 60, 64], // Fmaj7
      [48, 55, 57, 62, 64], // C6/9
      [43, 55, 58, 62, 65], // Gm9
      [45, 52, 55, 61, 64]  // A7
    ];
    const chordsBridge = [
      [46, 53, 57, 62, 65], // Bbmaj7
      [48, 55, 59, 62, 64]  // Cadd9
    ];
    const chordBuild = [45, 52, 57, 61, 64]; // A7sus4 -> A7 lift

    const bassA1 = [38, 34, 41, 36]; // D2, Bb1, F2, C2
    const bassA2 = [38, 41, 34, 33]; // D2, F2, Bb1, A1
    const bassB1 = [43, 38, 34, 33]; // G2, D2, Bb1, A1
    const bassB2 = [41, 36, 43, 33]; // F2, C2, G2, A1
    const bassBridge = [34, 36];     // Bb1, C2

    const arpPatterns = [
      [0, 2, 4, 3, 2, 4, 1, 3],
      [0, 2, 3, 4, 2, 3, 1, 2],
      [0, 2, 4, 3, 1, 3, 4, 2],
      [0, 1, 3, 4, 2, 3, 4, 1],
      [4, 3, 2, 4, 1, 3, 2, 0]
    ];

    // Two distinct lead phrases for Section B + high energetic hook for Section C
    const leadB1 = [
      [74, null, null, 72, null, 69, null, null, 70, null, 69, null, 67, null, null, null],
      [69, null, null, 72, null, 74, null, null, 76, null, 74, null, 72, null, null, null],
      [74, null, 77, null, 74, null, 72, null, 69, null, null, 67, 65, null, null, null],
      [67, null, 69, null, 72, null, 74, null, 69, null, null, null, null, null, null, null]
    ];
    const leadB2 = [
      [77, null, 76, null, 72, null, null, 69, 72, null, 74, null, 72, null, null, null],
      [79, null, null, 76, null, 72, null, 74, 76, null, 74, null, 72, null, null, null],
      [74, null, 70, null, 74, null, 77, null, 79, null, 77, null, 74, null, 72, null],
      [73, null, null, 74, null, 76, null, null, 77, null, 76, null, 74, null, 72, null]
    ];
    const leadC = [
      [74, null, 77, null, 81, null, 79, null, 77, null, 74, null, 72, null, null, null],
      [74, null, null, 77, null, 81, null, 77, 74, null, 72, null, 69, null, 72, null],
      [77, null, 79, null, 81, null, 79, null, 76, null, 72, null, 74, null, null, null],
      [76, null, 74, null, 72, null, 74, null, 76, null, 79, null, 76, null, 74, null]
    ];

    const stepDur = (60 / 96) / 4; // 16th note @ 96 BPM (~156ms)
    this.musicStep = 0;
    this._musicCycle = 0;

    // Drum helpers for crisp, punchy, louder beats
    const triggerKick = (t, power = 1.0, muted = false) => {
      const kOsc = this.ctx.createOscillator();
      const kG = this.ctx.createGain();
      kOsc.type = 'sine';
      kOsc.frequency.setValueAtTime(muted ? 115 : 148, t);
      kOsc.frequency.exponentialRampToValueAtTime(muted ? 44 : 40, t + 0.13);
      kG.gain.setValueAtTime(0.0001, t);
      kG.gain.linearRampToValueAtTime((muted ? 0.36 : 0.56) * power, t + 0.004);
      kG.gain.exponentialRampToValueAtTime(0.0001, t + (muted ? 0.15 : 0.22));
      kOsc.connect(kG);
      kG.connect(drumDest);
      kOsc.start(t);
      kOsc.stop(t + 0.24);

      // Punchy beater click transient so the kick cuts through on laptop/phone speakers
      if (!muted) {
        const click = this.ctx.createOscillator();
        const cG = this.ctx.createGain();
        click.type = 'triangle';
        click.frequency.setValueAtTime(290, t);
        click.frequency.exponentialRampToValueAtTime(82, t + 0.022);
        cG.gain.setValueAtTime(0.0001, t);
        cG.gain.linearRampToValueAtTime(0.24 * power, t + 0.0015);
        cG.gain.exponentialRampToValueAtTime(0.0001, t + 0.026);
        click.connect(cG);
        cG.connect(drumDest);
        click.start(t);
        click.stop(t + 0.03);
      }
    };

    const triggerSnare = (t, power = 1.0, isGhost = false, isRim = false) => {
      if (this.noiseBuffer) {
        const sn = this.ctx.createBufferSource();
        sn.buffer = this.noiseBuffer;
        const sf = this.ctx.createBiquadFilter();
        sf.type = 'bandpass';
        sf.frequency.value = isGhost ? 1420 : (isRim ? 2100 : 1850);
        sf.Q.value = isRim ? 2.2 : 1.15;
        const sg = this.ctx.createGain();
        const nVol = (isGhost ? 0.095 : (isRim ? 0.16 : 0.26)) * power;
        const nDur = isGhost ? 0.055 : (isRim ? 0.065 : 0.125);
        sg.gain.setValueAtTime(0.0001, t);
        sg.gain.linearRampToValueAtTime(nVol, t + 0.002);
        sg.gain.exponentialRampToValueAtTime(0.0001, t + nDur);
        sn.connect(sf);
        sf.connect(sg);
        sg.connect(drumDest);
        sn.start(t, Math.random() * 1.1, nDur + 0.015);
      }

      if (!isGhost) {
        const body = this.ctx.createOscillator();
        const bG = this.ctx.createGain();
        body.type = 'triangle';
        body.frequency.setValueAtTime(isRim ? 440 : 215, t);
        body.frequency.exponentialRampToValueAtTime(isRim ? 185 : 122, t + (isRim ? 0.03 : 0.065));
        bG.gain.setValueAtTime(0.0001, t);
        bG.gain.linearRampToValueAtTime((isRim ? 0.15 : 0.21) * power, t + 0.002);
        bG.gain.exponentialRampToValueAtTime(0.0001, t + (isRim ? 0.038 : 0.082));
        body.connect(bG);
        bG.connect(drumDest);
        body.start(t);
        body.stop(t + 0.09);
      }
    };

    const triggerHat = (t, vol = 0.08, isOpen = false) => {
      if (!this.noiseBuffer) return;
      const hh = this.ctx.createBufferSource();
      hh.buffer = this.noiseBuffer;
      const hf = this.ctx.createBiquadFilter();
      hf.type = 'highpass';
      hf.frequency.value = isOpen ? 4600 : 6200;
      const hg = this.ctx.createGain();
      const dur = isOpen ? 0.19 : 0.038;
      hg.gain.setValueAtTime(0.0001, t);
      hg.gain.linearRampToValueAtTime(vol, t + 0.0015);
      hg.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      hh.connect(hf);
      hf.connect(hg);
      hg.connect(drumDest);
      hh.start(t, Math.random() * 1.4, dur + 0.015);
    };

    const triggerTom = (t, startFreq, endFreq, vol = 0.22) => {
      const tom = this.ctx.createOscillator();
      const tG = this.ctx.createGain();
      tom.type = 'triangle';
      tom.frequency.setValueAtTime(startFreq, t);
      tom.frequency.exponentialRampToValueAtTime(endFreq, t + 0.14);
      tG.gain.setValueAtTime(0.0001, t);
      tG.gain.linearRampToValueAtTime(vol, t + 0.003);
      tG.gain.exponentialRampToValueAtTime(0.0001, t + 0.17);
      tom.connect(tG);
      tG.connect(drumDest);
      tom.start(t);
      tom.stop(t + 0.19);
    };

    const playStep = () => {
      if (!this.menuMusicActive || !this.menuMusicEnabled || !this.ctx || !this.musicGain) return;
      if (this.ctx.state !== 'running') return;
      const step = this.musicStep % 384; // 24 bars
      const bar24 = Math.floor(step / 16); // 0..23
      const localStep = step % 16;
      // Subtle pocket swing on odd 16ths
      const swing = (localStep % 2 === 1) ? 0.009 : 0;
      const t = this.ctx.currentTime + 0.02 + swing;

      const isIntro = (bar24 === 0 && this._musicCycle === 0);
      const isA1 = (bar24 >= 1 && bar24 <= 4);
      const isA2 = (bar24 >= 5 && bar24 <= 8);
      const isB1 = (bar24 >= 9 && bar24 <= 12);
      const isB2 = (bar24 >= 13 && bar24 <= 16);
      const isBridge = (bar24 === 17 || bar24 === 18);
      const isBuild = (bar24 === 19);
      const isChorus = (bar24 >= 20 && bar24 <= 23);

      let bar4 = 0;
      let chord = chordsA1[0];
      let bassRoot = bassA1[0];
      if (isIntro) {
        chord = chordsA1[0];
        bassRoot = bassA1[0];
      } else if (isA1) {
        bar4 = bar24 - 1;
        chord = chordsA1[bar4];
        bassRoot = bassA1[bar4];
      } else if (isA2) {
        bar4 = bar24 - 5;
        chord = chordsA2[bar4];
        bassRoot = bassA2[bar4];
      } else if (isB1) {
        bar4 = bar24 - 9;
        chord = chordsB1[bar4];
        bassRoot = bassB1[bar4];
      } else if (isB2) {
        bar4 = bar24 - 13;
        chord = chordsB2[bar4];
        bassRoot = bassB2[bar4];
      } else if (isBridge) {
        bar4 = bar24 - 17;
        chord = chordsBridge[bar4];
        bassRoot = bassBridge[bar4];
      } else if (isBuild) {
        chord = chordBuild;
        bassRoot = 33; // A1
      } else if (isChorus) {
        bar4 = bar24 - 20;
        chord = chordsA1[bar4];
        bassRoot = bassA1[bar4];
      }

      // 1. Warm evolving atmospheric pad chord on bar start
      if (localStep === 0) {
        const padDur = stepDur * 16.4;
        const padFilter = this.ctx.createBiquadFilter();
        padFilter.type = 'lowpass';
        padFilter.frequency.value = isChorus ? 1320 : (isB1 || isB2) ? 1150 : isBridge ? 760 : isBuild ? 1450 : 900;
        const padG = this.ctx.createGain();
        const padPeak = isBridge ? 0.115 : isChorus ? 0.095 : 0.08;
        padG.gain.setValueAtTime(0.0001, t);
        padG.gain.linearRampToValueAtTime(padPeak, t + 0.36);
        padG.gain.setValueAtTime(padPeak * 0.85, t + padDur - 0.5);
        padG.gain.exponentialRampToValueAtTime(0.0001, t + padDur);
        padFilter.connect(padG);
        padG.connect(this.musicGain);

        chord.slice(1, 5).forEach((note, idx) => {
          const osc = this.ctx.createOscillator();
          osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
          osc.frequency.setValueAtTime(m2f(note), t);
          osc.detune.value = (idx - 1.5) * 6.5;
          osc.connect(padFilter);
          osc.start(t);
          osc.stop(t + padDur + 0.05);
        });
      }

      // 2. Punchy sub-bass with section-specific grooves & octave bounces
      const bassHit = isIntro
        ? (localStep === 0 || localStep === 12)
        : isBridge
          ? (localStep === 0 || localStep === 8)
          : isBuild
            ? (localStep % 4 === 0)
            : (isB2 || isChorus)
              ? (localStep === 0 || localStep === 3 || localStep === 6 || localStep === 10 || localStep === 14)
              : (localStep === 0 || localStep === 6 || localStep === 10 || (bar4 === 3 && localStep === 14));
      if (bassHit) {
        let note = bassRoot;
        if ((isB2 || isChorus) && (localStep === 3 || localStep === 14)) note += 12; // Octave bounce
        else if (bar4 === 3 && localStep === 14) note += 2; // Walk-up into next bar
        const osc = this.ctx.createOscillator();
        const subF = this.ctx.createBiquadFilter();
        subF.type = 'lowpass';
        subF.frequency.value = (isChorus || isB2) ? 310 : isBridge ? 190 : 250;
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(m2f(note), t);
        const dur = isBridge ? stepDur * 7.5 : (localStep === 0 ? stepDur * 3.8 : stepDur * 2.4);
        const peak = localStep === 0 ? 0.28 : 0.17;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(peak, t + 0.015);
        g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(subF);
        subF.connect(g);
        g.connect(this.musicGain);
        osc.start(t);
        osc.stop(t + dur + 0.04);
      }

      // 3. Echoey clean-guitar arpeggio plucks (rotates pattern every bar & cycle!)
      const pluckHit = isBridge
        ? (localStep === 0 || localStep === 6 || localStep === 12)
        : (localStep % 2 === 0 || localStep === 7 || ((isChorus || bar4 === 3) && localStep === 15));
      if (pluckHit) {
        const arpSet = arpPatterns[(bar24 + this._musicCycle) % arpPatterns.length];
        const pIdx = Math.floor(localStep / 2) % 8;
        const octShift = (isChorus && localStep % 4 === 2) ? 24 : ((localStep === 15) ? 24 : 12);
        const note = chord[arpSet[pIdx]] + octShift;
        const osc = this.ctx.createOscillator();
        const osc2 = this.ctx.createOscillator();
        const f = this.ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(isChorus ? 2100 : isBridge ? 1280 : 1780, t);
        f.frequency.exponentialRampToValueAtTime(480, t + 0.32);
        const g = this.ctx.createGain();
        osc.type = 'triangle';
        osc2.type = 'sawtooth';
        const freq = m2f(note);
        osc.frequency.setValueAtTime(freq, t);
        osc2.frequency.setValueAtTime(freq, t);
        const g2 = this.ctx.createGain();
        g2.gain.value = 0.2;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(localStep % 4 === 0 ? 0.088 : 0.058, t + 0.006);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.38);
        osc.connect(f);
        osc2.connect(g2);
        g2.connect(f);
        f.connect(g);
        g.connect(this.musicDelayInput || this.musicGain);
        osc.start(t);
        osc2.start(t);
        osc.stop(t + 0.42);
        osc2.stop(t + 0.42);
      }

      // 4. Warm Rhodes electric piano chord stabs (adds bounce in A1, A2 & Chorus)
      if ((isA1 || isA2 || isChorus) && (localStep === 3 || localStep === 10 || (isA2 && localStep === 14))) {
        const epG = this.ctx.createGain();
        epG.gain.setValueAtTime(0.0001, t);
        epG.gain.linearRampToValueAtTime(isChorus ? 0.056 : 0.048, t + 0.012);
        epG.gain.exponentialRampToValueAtTime(0.0001, t + 0.52);
        epG.connect(this.musicDelayInput || this.musicGain);
        chord.slice(1, 4).forEach((n) => {
          const o = this.ctx.createOscillator();
          o.type = 'sine';
          o.frequency.setValueAtTime(m2f(n + 12), t);
          o.connect(epG);
          o.start(t);
          o.stop(t + 0.55);
        });
      }

      // 5. Singing dual-oscillator synth lead (distinct phrases across B1, B2 & Chorus!)
      const leadNote = isB1 ? leadB1[bar4][localStep] : isB2 ? leadB2[bar4][localStep] : isChorus ? leadC[bar4][localStep] : null;
      if (leadNote) {
        const lOsc = this.ctx.createOscillator();
        const lOsc2 = this.ctx.createOscillator();
        const lFilt = this.ctx.createBiquadFilter();
        lFilt.type = 'lowpass';
        lFilt.frequency.setValueAtTime(isChorus ? 2200 : 1700, t);
        lFilt.Q.value = 1.6;
        const lG = this.ctx.createGain();
        const l2G = this.ctx.createGain();
        l2G.gain.value = isChorus ? 0.3 : 0.16;
        lOsc.type = 'triangle';
        lOsc2.type = 'sawtooth';
        const lFreq = m2f(leadNote);
        lOsc.frequency.setValueAtTime(lFreq, t);
        lOsc2.frequency.setValueAtTime(lFreq, t);
        lOsc2.detune.value = 6;
        lG.gain.setValueAtTime(0.0001, t);
        lG.gain.linearRampToValueAtTime(isChorus ? 0.088 : 0.075, t + 0.028);
        lG.gain.exponentialRampToValueAtTime(0.0001, t + 0.58);
        lOsc.connect(lFilt);
        lOsc2.connect(l2G);
        l2G.connect(lFilt);
        lFilt.connect(lG);
        lG.connect(this.musicDelayInput || this.musicGain);
        lOsc.start(t);
        lOsc2.start(t);
        lOsc.stop(t + 0.62);
        lOsc2.stop(t + 0.62);
      }

      // 6. LOUD, PUNCHY, EVOLVING DRUM KIT (enters right away in Bar 0 pickup -> full beat at Bar 1!)
      if (isIntro) {
        // Quick 1-bar pulse intro + energetic fill straight into Bar 1 drop
        if (localStep === 0 || localStep === 8) triggerKick(t, 0.72, true);
        if (localStep % 2 === 0 && localStep < 12) triggerHat(t, 0.055 + localStep * 0.004, false);
        if (localStep === 12) triggerSnare(t, 0.72, false, true);
        if (localStep === 13) triggerSnare(t, 0.55, true, false);
        if (localStep === 14) triggerTom(t, 195, 115, 0.24);
        if (localStep === 15) triggerTom(t, 155, 88, 0.26);
      } else if (isBridge) {
        // Keeps punchy half-time groove alive during the brief atmospheric breath
        if (localStep === 0 || localStep === 10) triggerKick(t, 0.85, true);
        if (localStep === 8) triggerSnare(t, 0.82, false, true);
        if (localStep % 4 === 2) triggerHat(t, 0.075, localStep === 14);
      } else if (isBuild) {
        // Rising snare/kick/tom build-up bar into the Chorus!
        if (localStep % 4 === 0) triggerKick(t, 0.92, false);
        const snareOnBuild = (localStep < 8 && localStep % 4 === 2) || (localStep >= 8 && localStep < 12 && localStep % 2 === 0) || (localStep >= 12);
        if (snareOnBuild) {
          const buildPower = 0.55 + (localStep / 15) * 0.65;
          triggerSnare(t, buildPower, false, localStep < 8);
        }
        if (localStep === 14) triggerTom(t, 200, 110, 0.26);
        if (localStep === 15) triggerTom(t, 150, 82, 0.30);
        if (localStep % 2 === 0) triggerHat(t, 0.085, localStep === 14);
      } else {
        // Full groove sections: A1, A2, B1, B2, Chorus — distinct patterns & fills so it stays fresh!
        const isFillBar = (bar24 === 4 || bar24 === 8 || bar24 === 16 || bar24 === 23);

        // Kick patterns vary by section
        let kickHit = false;
        let kickPower = 1.0;
        if (isChorus) {
          kickHit = localStep === 0 || localStep === 4 || localStep === 8 || localStep === 10 || localStep === 12 || (localStep === 14 && !isFillBar);
          kickPower = (localStep === 0 || localStep === 8) ? 1.12 : 0.86;
        } else if (isB1 || isB2) {
          kickHit = localStep === 0 || localStep === 3 || localStep === 7 || localStep === 10 || (isB2 && localStep === 14);
          kickPower = localStep === 0 ? 1.10 : 0.88;
        } else if (isA2) {
          kickHit = localStep === 0 || localStep === 6 || localStep === 8 || localStep === 10 || (isFillBar && localStep === 14);
          kickPower = (localStep === 0 || localStep === 8) ? 1.06 : 0.84;
        } else {
          kickHit = localStep === 0 || localStep === 10 || (bar4 % 2 === 1 && localStep === 7) || (isFillBar && localStep === 14);
          kickPower = localStep === 0 ? 1.08 : 0.86;
        }
        if (kickHit) triggerKick(t, kickPower, false);

        // Snare + woody rimshot backbeats + ghost notes + bar-end fills
        const snareMain = (localStep === 4 || localStep === 12);
        const snareGhost = !isFillBar && (
          localStep === 9 ||
          ((isB1 || isB2 || isChorus) && localStep === 15) ||
          ((isA2 || isB2) && localStep === 7)
        );
        if (snareMain) {
          triggerSnare(t, isChorus ? 1.14 : (isA1 ? 0.96 : 1.06), false, isA1 && bar4 === 0 && localStep === 4);
        } else if (snareGhost) {
          triggerSnare(t, 0.9, true, false);
        }

        // Crisp live drum fills on transition bars (4, 8, 16, 23)
        if (isFillBar) {
          if (localStep === 13) triggerSnare(t, 0.95, true, false);
          if (localStep === 14) triggerTom(t, 210, 125, 0.25);
          if (localStep === 15) {
            triggerTom(t, 165, 92, 0.28);
            triggerSnare(t, 0.85, false, false);
          }
        }

        // Crisp hi-hats (16ths in B2 & Chorus, swung 8ths otherwise) + open hat breaths
        if (isB2 || isChorus) {
          const isOpen = (localStep === 14 || (isChorus && localStep === 6));
          const hVol = isOpen ? 0.135 : (localStep % 4 === 2 ? 0.095 : (localStep % 2 === 0 ? 0.062 : 0.036));
          triggerHat(t, hVol, isOpen);
        } else if (localStep % 2 === 0) {
          const isOpen = (isB1 && localStep === 14) || (isA2 && localStep === 14);
          const hVol = isOpen ? 0.125 : (localStep % 4 === 2 ? 0.092 : 0.055);
          triggerHat(t, hVol, isOpen);
        }
      }

      this.musicStep++;
      if (this.musicStep >= 384) {
        this.musicStep = 16; // Loop seamlessly back to Bar 1 (full beat!) after first play
        this._musicCycle++;
      }
    };

    playStep();
    this.musicTimer = setInterval(playStep, stepDur * 1000);
  },

  stopMenuMusic() {
    if (this.musicGain && this.ctx) {
      const now = this.ctx.currentTime;
      this.musicGain.gain.cancelScheduledValues(now);
      this.musicGain.gain.setTargetAtTime(0, now, 0.22);
    }
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  },

  setEnabled(flag) {
    this.enabled = !!flag;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? this.masterVolume : 0, this.ctx.currentTime, 0.03);
    }
  },

  setMasterVolume(vol01) {
    this.masterVolume = Math.max(0, Math.min(1, Number(vol01) || 0));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.enabled ? this.masterVolume : 0, this.ctx.currentTime, 0.025);
    }
  },

  setMenuMusicEnabled(flag) {
    this.menuMusicEnabled = !!flag;
    if (!this.menuMusicEnabled) {
      this.stopMenuMusic();
    } else if (this.menuMusicActive && this.initialized) {
      this.startMenuMusic();
    }
  },

  silence() {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (this.dirtGain) this.dirtGain.gain.setTargetAtTime(0, now, 0.05);
    if (this.skidGain) this.skidGain.gain.setTargetAtTime(0, now, 0.05);
    if (this.windGain) this.windGain.gain.setTargetAtTime(0, now, 0.08);
    if (this.motorGain) this.motorGain.gain.setTargetAtTime(0, now, 0.04);
    if (this.squeakGain) this.squeakGain.gain.setTargetAtTime(0, now, 0.03);
  },

  // Dramatic lithium-ion battery thermal runaway & explosion SFX (Qlife CityOne 2.0 5% failure!)
  playBatteryExplosion() {
    this.init();
    if (!this.initialized || !this.enabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      // 1. Massive low-end sub-bass explosion boom
      const boom = this.ctx.createOscillator();
      const boomG = this.ctx.createGain();
      boom.type = 'sine';
      boom.frequency.setValueAtTime(135, now);
      boom.frequency.exponentialRampToValueAtTime(24, now + 0.68);
      boomG.gain.setValueAtTime(0.001, now);
      boomG.gain.linearRampToValueAtTime(0.72, now + 0.012);
      boomG.gain.exponentialRampToValueAtTime(0.0001, now + 0.78);
      boom.connect(boomG);
      boomG.connect(this.masterGain);
      boom.start(now);
      boom.stop(now + 0.80);

      // 2. Concussive fiery blast noise roar
      if (this.noiseBuffer) {
        const blast = this.ctx.createBufferSource();
        blast.buffer = this.noiseBuffer;
        const bFilt = this.ctx.createBiquadFilter();
        bFilt.type = 'lowpass';
        bFilt.frequency.setValueAtTime(3400, now);
        bFilt.frequency.exponentialRampToValueAtTime(220, now + 1.05);
        const bGain = this.ctx.createGain();
        bGain.gain.setValueAtTime(0.001, now);
        bGain.gain.linearRampToValueAtTime(0.68, now + 0.018);
        bGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
        blast.connect(bFilt);
        bFilt.connect(bGain);
        bGain.connect(this.masterGain);
        blast.start(now, 0, 1.18);

        // 3. Sharp electrical lithium arc pops & sizzle crackles
        for (let i = 0; i < 6; i++) {
          const tPop = now + 0.05 + i * 0.095 + Math.random() * 0.04;
          const pop = this.ctx.createBufferSource();
          pop.buffer = this.noiseBuffer;
          const pf = this.ctx.createBiquadFilter();
          pf.type = 'bandpass';
          pf.frequency.value = 1800 + Math.random() * 2600;
          pf.Q.value = 2.8;
          const pg = this.ctx.createGain();
          pg.gain.setValueAtTime(0.001, tPop);
          pg.gain.linearRampToValueAtTime(0.24 * (1 - i * 0.11), tPop + 0.006);
          pg.gain.exponentialRampToValueAtTime(0.0001, tPop + 0.09);
          pop.connect(pf);
          pf.connect(pg);
          pg.connect(this.masterGain);
          pop.start(tPop, Math.random() * 1.2, 0.10);
        }
      }
    } catch (e) {}
  },

  // Soft daytime forest songbird chirp
  playBirdChirp() {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const notes = Math.random() < 0.5 ? 2 : 3;
      const baseFreq = 2600 + Math.random() * 1400;
      const vol = 0.012 + Math.random() * 0.008;

      for (let i = 0; i < notes; i++) {
        const t0 = now + i * 0.11;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        const f1 = baseFreq + (i % 2 === 0 ? 0 : 420);
        osc.frequency.setValueAtTime(f1, t0);
        osc.frequency.exponentialRampToValueAtTime(f1 * (Math.random() < 0.5 ? 1.22 : 0.82), t0 + 0.075);

        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(vol, t0 + 0.018);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.085);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t0);
        osc.stop(t0 + 0.09);
      }
    } catch (e) {}
  },

  // Impact-scaled landing: scales from soft tap to aggressive heavy slam + louder pressurized suspension
  playLanding(impactVel, onWood, isRear) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const last = isRear ? this.lastLandRear : this.lastLandFront;
      if (now - last < 0.11) return;
      if (isRear) this.lastLandRear = now;
      else this.lastLandFront = now;

      const intensity = Math.max(0.22, Math.min(1.0, (impactVel - 110) / 420));
      // Extra aggressiveness factor that ramps up sharply on big drops & flat slams
      const heavy = Math.max(0, Math.min(1.0, (impactVel - 310) / 360));
      const s = (typeof timeScale === 'number') ? Math.max(0.4, timeScale) : 1.0;
      const pitchMul = 0.55 + 0.45 * s;
      const durMul = 1 / Math.sqrt(s);

      // 1. Tire & casing thud (deepens & punches much harder on big hits)
      const thump = this.ctx.createOscillator();
      const thumpGain = this.ctx.createGain();
      thump.type = heavy > 0.35 ? 'triangle' : 'sine';
      thump.frequency.setValueAtTime(((onWood ? 142 : 98) + heavy * 28) * pitchMul, now);
      thump.frequency.exponentialRampToValueAtTime((onWood ? 44 : 28) * pitchMul, now + (0.12 + heavy * 0.05) * durMul);
      thumpGain.gain.setValueAtTime(0.001, now);
      thumpGain.gain.linearRampToValueAtTime(0.22 * intensity + 0.22 * heavy, now + 0.006);
      thumpGain.gain.exponentialRampToValueAtTime(0.0008, now + (0.14 + heavy * 0.06) * durMul);
      thump.connect(thumpGain);
      thumpGain.connect(this.masterGain);
      thump.start(now);
      thump.stop(now + 0.21 * durMul);

      // Aggressive sub-slam punch on heavy landings
      if (heavy > 0.15) {
        const slam = this.ctx.createOscillator();
        const slamGain = this.ctx.createGain();
        slam.type = 'sawtooth';
        const slamFilter = this.ctx.createBiquadFilter();
        slamFilter.type = 'lowpass';
        slamFilter.frequency.setValueAtTime(240 + heavy * 220, now);
        slamFilter.frequency.exponentialRampToValueAtTime(55, now + 0.13);

        slam.frequency.setValueAtTime(76 + heavy * 20, now);
        slam.frequency.exponentialRampToValueAtTime(24, now + 0.13);
        slamGain.gain.setValueAtTime(0.001, now);
        slamGain.gain.linearRampToValueAtTime(0.20 * heavy, now + 0.005);
        slamGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.14);

        slam.connect(slamFilter);
        slamFilter.connect(slamGain);
        slamGain.connect(this.masterGain);
        slam.start(now);
        slam.stop(now + 0.15);
      }

      if (this.noiseBuffer) {
        // 2. Packing dirt crunch (or sharp wood slam) — gets more aggressive & wider on big hits
        const dirtBurst = this.ctx.createBufferSource();
        dirtBurst.buffer = this.noiseBuffer;
        const dFilter = this.ctx.createBiquadFilter();
        dFilter.type = 'bandpass';
        dFilter.Q.value = onWood ? 1.8 : (0.95 - heavy * 0.3);
        dFilter.frequency.setValueAtTime((onWood ? 620 : 520) + heavy * 420, now);
        dFilter.frequency.exponentialRampToValueAtTime(onWood ? 280 : 175, now + 0.17 + heavy * 0.06);

        const dGain = this.ctx.createGain();
        dGain.gain.setValueAtTime(0.0001, now);
        dGain.gain.linearRampToValueAtTime((onWood ? 0.22 : 0.25) * intensity + 0.20 * heavy, now + 0.012);
        dGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.19 + heavy * 0.06);

        dirtBurst.connect(dFilter);
        dFilter.connect(dGain);
        dGain.connect(this.masterGain);
        dirtBurst.start(now, Math.random() * 1.4, 0.26);

        // 3. Pressurized hydraulic/air suspension compression ("PSSHHH!") — noticeably louder on big drops
        const hasSuspension = !(isRear && (tuning.bikeModel === 'trickshot' || tuning.bikeModel === 'trickshot_legacy' || tuning.bikeModel === 'coop' || tuning.bikeModel === 'coop_legacy'));
        if (hasSuspension) {
          const suspSrc = this.ctx.createBufferSource();
          suspSrc.buffer = this.noiseBuffer;
          const sFilter = this.ctx.createBiquadFilter();
          sFilter.type = 'bandpass';
          sFilter.Q.value = 1.45;
          sFilter.frequency.setValueAtTime((2400 + heavy * 1100) * pitchMul, now + 0.005);
          sFilter.frequency.exponentialRampToValueAtTime(740 * pitchMul, now + (0.20 + heavy * 0.07) * durMul);

          const sGain = this.ctx.createGain();
          sGain.gain.setValueAtTime(0.0001, now + 0.004);
          sGain.gain.linearRampToValueAtTime(0.22 * intensity + 0.26 * heavy, now + 0.018);
          sGain.gain.exponentialRampToValueAtTime(0.0008, now + (0.22 + heavy * 0.08) * durMul);

          suspSrc.connect(sFilter);
          sFilter.connect(sGain);
          sGain.connect(this.masterGain);
          suspSrc.start(now + 0.004, Math.random() * 1.4, 0.31 * durMul);
        }
      }

      // 4. Aggressive chain slap & frame clack on heavy drops
      if (intensity > 0.45) {
        const settle = this.ctx.createOscillator();
        const settleGain = this.ctx.createGain();
        settle.type = 'triangle';
        settle.frequency.setValueAtTime(860 + heavy * 340, now + 0.016);
        settle.frequency.exponentialRampToValueAtTime(190, now + 0.075);
        settleGain.gain.setValueAtTime(0.035 * intensity + 0.07 * heavy, now + 0.016);
        settleGain.gain.exponentialRampToValueAtTime(0.0006, now + 0.08);
        settle.connect(settleGain);
        settleGain.connect(this.masterGain);
        settle.start(now + 0.016);
        settle.stop(now + 0.085);
      }
    } catch (e) {}
  },

  // Distinct rubber-bumper + metallic frame clunk when suspension hits 100% travel bottom-out
  playBottomOut(impactSpeed, isRear) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const last = isRear ? this.lastBottomRear : this.lastBottomFront;
      if (now - last < 0.22) return;
      if (isRear) this.lastBottomRear = now;
      else this.lastBottomFront = now;

      const power = Math.max(0.25, Math.min(1.0, (impactSpeed - 85) / 260));
      const s = (typeof timeScale === 'number') ? Math.max(0.4, timeScale) : 1.0;
      const pitchMul = 0.55 + 0.45 * s;
      const durMul = 1 / Math.sqrt(s);

      // Dense rubber bottom-out bumper thud
      const thud = this.ctx.createOscillator();
      const thudGain = this.ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(155 * pitchMul, now);
      thud.frequency.exponentialRampToValueAtTime(48 * pitchMul, now + 0.085 * durMul);
      thudGain.gain.setValueAtTime(0.001, now);
      thudGain.gain.linearRampToValueAtTime(0.26 * power, now + 0.004);
      thudGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.095 * durMul);
      thud.connect(thudGain);
      thudGain.connect(this.masterGain);
      thud.start(now);
      thud.stop(now + 0.10 * durMul);

      // Metallic fork-crown / linkage clunk
      const clunk = this.ctx.createOscillator();
      const clunkGain = this.ctx.createGain();
      clunk.type = 'square';
      const cFilter = this.ctx.createBiquadFilter();
      cFilter.type = 'bandpass';
      cFilter.frequency.value = (isRear ? 520 : 680) * pitchMul;
      cFilter.Q.value = 3.2;

      clunk.frequency.setValueAtTime((isRear ? 320 : 410) * pitchMul, now);
      clunk.frequency.exponentialRampToValueAtTime(140 * pitchMul, now + 0.055 * durMul);
      clunkGain.gain.setValueAtTime(0.14 * power, now);
      clunkGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.06 * durMul);

      clunk.connect(cFilter);
      cFilter.connect(clunkGain);
      clunkGain.connect(this.masterGain);
      clunk.start(now);
      clunk.stop(now + 0.065 * durMul);
    } catch (e) {}
  },

  // Quiet nighttime cricket trill
  playCricketChirp() {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const pulses = 4;
      const freq = 4150 + Math.random() * 350;
      const vol = 0.011 + Math.random() * 0.006;

      for (let i = 0; i < pulses; i++) {
        const t0 = now + i * 0.048;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, t0);

        gain.gain.setValueAtTime(0.0001, t0);
        gain.gain.linearRampToValueAtTime(vol, t0 + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.036);

        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(t0);
        osc.stop(t0 + 0.04);
      }
    } catch (e) {}
  },

  // Subtle high-engagement freehub click when coasting
  playHubClick(speedNorm) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(2900 + Math.random() * 220, now);
      osc.frequency.exponentialRampToValueAtTime(1100, now + 0.008);

      gain.gain.setValueAtTime(0.014 * Math.min(1, speedNorm), now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.011);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.013);
    } catch (e) {}
  },

  // Granular loose dirt/pebble crunch as knobby tires roll over the trail
  playDirtGrit(speedNorm) {
    if (!this.initialized || !this.enabled || !this.ctx || !this.noiseBuffer) return;
    try {
      const now = this.ctx.currentTime;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 780 + Math.random() * 1450;
      filter.Q.value = 1.6 + Math.random() * 1.4;

      const dur = 0.014 + Math.random() * 0.022;
      const vol = (0.022 + Math.random() * 0.026) * Math.min(1, 0.25 + speedNorm * 0.9);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now, Math.random() * 1.6, dur + 0.005);
    } catch (e) {}
  },

  // Hollow cedar plank knock when rolling over wooden bridges, kickers & drops
  playWoodPlank(speedNorm) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      const base = 185 + Math.random() * 75;
      osc.frequency.setValueAtTime(base, now);
      osc.frequency.exponentialRampToValueAtTime(base * 0.52, now + 0.032);

      const vol = (0.028 + Math.random() * 0.018) * Math.min(1, 0.35 + speedNorm * 0.75);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(vol, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.036);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.04);
    } catch (e) {}
  },

  // Wet aerated-oil "squish / slurp" sound when a cavitated RockShox 35 Gold RL damper compresses!
  playForkCavitationSquish(intensity = 0.8) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const p = Math.max(0.28, Math.min(1.0, intensity));
      const s = (typeof timeScale === 'number') ? Math.max(0.4, timeScale) : 1.0;
      const pitchMul = 0.62 + 0.38 * s;
      const durMul = 1 / Math.sqrt(s);
      const dur = (0.125 + p * 0.045) * durMul;

      // 1. Resonant swept hydraulic fluid "SHLURP / SQUISH" bandpass noise
      if (this.noiseBuffer) {
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;
        const filt = this.ctx.createBiquadFilter();
        filt.type = 'bandpass';
        filt.Q.value = 5.4;
        const f0 = (420 + Math.random() * 90) * pitchMul;
        const fPeak = (1520 + p * 540 + Math.random() * 140) * pitchMul;
        filt.frequency.setValueAtTime(f0, now);
        filt.frequency.exponentialRampToValueAtTime(fPeak, now + dur * 0.52);
        filt.frequency.exponentialRampToValueAtTime(f0 * 1.25, now + dur);

        const g = this.ctx.createGain();
        g.gain.setValueAtTime(0.0001, now);
        g.gain.linearRampToValueAtTime(0.26 * p, now + dur * 0.22);
        g.gain.exponentialRampToValueAtTime(0.0006, now + dur);

        src.connect(filt);
        filt.connect(g);
        g.connect(this.masterGain);
        src.start(now, Math.random() * 1.3, dur + 0.02);
      }

      // 2. Aerated oil micro-bubble "bloop-slurp" chirps inside the Motion Control damper
      const bubbles = p > 0.65 ? 3 : 2;
      for (let i = 0; i < bubbles; i++) {
        const t0 = now + i * (0.026 * durMul) + Math.random() * 0.008;
        const bOsc = this.ctx.createOscillator();
        const bG = this.ctx.createGain();
        bOsc.type = 'sine';
        const bf0 = (460 + i * 160 + Math.random() * 110) * pitchMul;
        bOsc.frequency.setValueAtTime(bf0, t0);
        bOsc.frequency.exponentialRampToValueAtTime(bf0 * 2.05, t0 + 0.032 * durMul);
        bG.gain.setValueAtTime(0.0001, t0);
        bG.gain.linearRampToValueAtTime(0.075 * p, t0 + 0.007 * durMul);
        bG.gain.exponentialRampToValueAtTime(0.0004, t0 + 0.036 * durMul);
        bOsc.connect(bG);
        bG.connect(this.masterGain);
        bOsc.start(t0);
        bOsc.stop(t0 + 0.042 * durMul);
      }
    } catch (e) {}
  },

  // Crisp metallic stanchion stress bend/creak right before a fork snaps (~85ms)!
  playForkFlexCreak() {
    this.init();
    if (!this.initialized || !this.enabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const groan = this.ctx.createOscillator();
      const gFilt = this.ctx.createBiquadFilter();
      gFilt.type = 'bandpass';
      gFilt.frequency.setValueAtTime(760, now);
      gFilt.frequency.exponentialRampToValueAtTime(1820, now + 0.085);
      gFilt.Q.value = 5.0;
      const gGain = this.ctx.createGain();
      groan.type = 'sawtooth';
      groan.frequency.setValueAtTime(320, now);
      groan.frequency.exponentialRampToValueAtTime(740, now + 0.085);
      gGain.gain.setValueAtTime(0.001, now);
      gGain.gain.linearRampToValueAtTime(0.24, now + 0.015);
      gGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
      groan.connect(gFilt);
      gFilt.connect(gGain);
      gGain.connect(this.masterGain);
      groan.start(now);
      groan.stop(now + 0.10);
    } catch (e) {}
  },

  // Crash impact & metallic fork-snap sound
  playCrash(forkSnap) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;

      // Heavy ground body/bike slam thud
      const thud = this.ctx.createOscillator();
      const thudGain = this.ctx.createGain();
      thud.type = 'triangle';
      thud.frequency.setValueAtTime(115, now);
      thud.frequency.exponentialRampToValueAtTime(26, now + 0.22);
      thudGain.gain.setValueAtTime(0.001, now);
      thudGain.gain.linearRampToValueAtTime(0.36, now + 0.008);
      thudGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.24);
      thud.connect(thudGain);
      thudGain.connect(this.masterGain);
      thud.start(now);
      thud.stop(now + 0.26);

      // Gravel & dirt tumble slide burst
      if (this.noiseBuffer) {
        const slide = this.ctx.createBufferSource();
        slide.buffer = this.noiseBuffer;
        const sFilter = this.ctx.createBiquadFilter();
        sFilter.type = 'bandpass';
        sFilter.frequency.setValueAtTime(750, now);
        sFilter.frequency.exponentialRampToValueAtTime(240, now + 0.42);
        sFilter.Q.value = 0.8;

        const sGain = this.ctx.createGain();
        sGain.gain.setValueAtTime(0.001, now);
        sGain.gain.linearRampToValueAtTime(0.28, now + 0.015);
        sGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.45);

        slide.connect(sFilter);
        sFilter.connect(sGain);
        sGain.connect(this.masterGain);
        slide.start(now, Math.random() * 1.2, 0.48);
      }

      // Sharp metallic/carbon crack + ring when the fork snaps!
      if (forkSnap) {
        const crack = this.ctx.createOscillator();
        const crackGain = this.ctx.createGain();
        crack.type = 'sawtooth';
        crack.frequency.setValueAtTime(1650, now);
        crack.frequency.exponentialRampToValueAtTime(280, now + 0.09);
        crackGain.gain.setValueAtTime(0.32, now);
        crackGain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
        crack.connect(crackGain);
        crackGain.connect(this.masterGain);
        crack.start(now);
        crack.stop(now + 0.12);

        const ping = this.ctx.createOscillator();
        const pingGain = this.ctx.createGain();
        ping.type = 'sine';
        ping.frequency.setValueAtTime(2420, now + 0.01);
        ping.frequency.exponentialRampToValueAtTime(1180, now + 0.28);
        pingGain.gain.setValueAtTime(0.14, now + 0.01);
        pingGain.gain.exponentialRampToValueAtTime(0.0008, now + 0.30);
        ping.connect(pingGain);
        pingGain.connect(this.masterGain);
        ping.start(now + 0.01);
        ping.stop(now + 0.32);
      }
    } catch (e) {}
  },

  // Crisp mechanical derailleur shift click + micro chain-clink
  playGearShift(upshift = true) {
    if (!this.initialized || !this.enabled || !this.ctx) return;
    try {
      const now = this.ctx.currentTime;
      const click = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      click.type = 'triangle';
      const f0 = upshift ? 1750 : 1450;
      const f1 = upshift ? 1250 : 980;
      click.frequency.setValueAtTime(f0, now);
      click.frequency.exponentialRampToValueAtTime(f1, now + 0.028);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.065, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.036);

      click.connect(gain);
      gain.connect(this.masterGain);
      click.start(now);
      click.stop(now + 0.04);

      if (this.noiseBuffer) {
        const clink = this.ctx.createBufferSource();
        clink.buffer = this.noiseBuffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = upshift ? 3200 : 2500;
        filter.Q.value = 3.5;
        const cGain = this.ctx.createGain();
        cGain.gain.setValueAtTime(0.0001, now + 0.006);
        cGain.gain.linearRampToValueAtTime(0.045, now + 0.01);
        cGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.042);

        clink.connect(filter);
        filter.connect(cGain);
        cGain.connect(this.masterGain);
        clink.start(now + 0.006, Math.random() * 1.4, 0.045);
      }
    } catch (e) {}
  },

  // Crisp mid-air slopestyle trick swoosh (respects Slomo timeScale)
  playTrickWhoosh(type = 'barspin') {
    if (!this.initialized || !this.enabled || !this.ctx || !this.noiseBuffer) return;
    try {
      const now = this.ctx.currentTime;
      const s = (typeof timeScale === 'number') ? Math.max(0.4, timeScale) : 1.0;
      const pitchMul = 0.6 + 0.4 * s;
      const dur = (type === 'superman' ? 0.28 : type === 'whip' ? 0.24 : 0.20) / Math.sqrt(s);

      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = type === 'barspin' ? 2.2 : 1.4;
      const fStart = (type === 'barspin' ? 1400 : type === 'tailwhip' ? 980 : type === 'whip' ? 760 : 620) * pitchMul;
      const fPeak = (type === 'barspin' ? 2600 : type === 'tailwhip' ? 1850 : type === 'whip' ? 1650 : 1280) * pitchMul;
      filter.frequency.setValueAtTime(fStart, now);
      filter.frequency.exponentialRampToValueAtTime(fPeak, now + dur * 0.45);
      filter.frequency.exponentialRampToValueAtTime(fStart * 0.72, now + dur);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + dur * 0.28);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now, Math.random() * 1.2, dur + 0.02);
    } catch (e) {}
  },

  update(b, dt, scale = 1.0) {
    if (!this.initialized || !this.ctx || !b) return;
    const now = this.ctx.currentTime;
    const grounded = b.front.grounded || b.rear.grounded;
    const speed = Math.hypot(b.cvx, b.cvy);
    const speedNorm = Math.min(1, speed / 950);
    const freqScale = 0.55 + 0.45 * Math.max(0.05, Math.min(1.0, scale));

    if (grounded && speed > 22) {
      const onWood = (b.front.grounded && b.front.onWood) || (b.rear.grounded && b.rear.onWood);
      // Warm low-end tire rumble (much quieter & smoother than before)
      const targetVol = onWood
        ? Math.min(0.05, 0.01 + speedNorm * 0.035)
        : Math.min(0.11, 0.015 + speedNorm * 0.085);
      const targetFreq = (onWood ? (150 + speedNorm * 90) : (165 + speedNorm * 165)) * freqScale;
      this.dirtGain.gain.setTargetAtTime(targetVol, now, 0.05);
      this.dirtFilter.frequency.setTargetAtTime(targetFreq, now, 0.05);

      // Speed-synced granular dirt/pebble crackles OR wooden plank knocks
      if (onWood) {
        this.plankAccum += speed * dt;
        if (this.plankAccum >= 26) {
          this.plankAccum = this.plankAccum % 26;
          this.playWoodPlank(speedNorm);
        }
      } else {
        this.gritAccum += speed * dt * (0.75 + Math.random() * 0.5);
        if (this.gritAccum >= 28) {
          this.gritAccum = 0;
          this.playDirtGrit(speedNorm);
        }
      }

      // Braking gravel skid
      const skidVol = (keys.down && speed > 90 && !onWood) ? Math.min(0.16, speedNorm * 0.18) : 0;
      this.skidGain.gain.setTargetAtTime(skidVol, now, 0.04);
    } else {
      this.dirtGain.gain.setTargetAtTime(0, now, 0.06);
      this.skidGain.gain.setTargetAtTime(0, now, 0.05);
    }

    // Qlife CityOne 2.0: 500W brushless hub motor whine + weak squeaky disc brake screech
    const isCityOne = (tuning.bikeModel === 'cityone' || tuning.bikeModel === 'cityone_legacy');
    if (this.motorGain && this.motorOsc1 && this.motorOsc2 && this.motorFilter) {
      if (isCityOne && keys.up && !b.batteryExploded && !(typeof isCrashed !== 'undefined' && isCrashed)) {
        const motorBase = (180 + speedNorm * 440) * freqScale;
        const motorVol = 0.058 + speedNorm * 0.052;
        this.motorOsc1.frequency.setTargetAtTime(motorBase, now, 0.05);
        this.motorOsc2.frequency.setTargetAtTime(motorBase * 2.02, now, 0.05);
        this.motorFilter.frequency.setTargetAtTime(Math.min(2600, motorBase * 2.4), now, 0.05);
        this.motorGain.gain.setTargetAtTime(motorVol, now, 0.06);
      } else {
        this.motorGain.gain.setTargetAtTime(0, now, 0.07);
      }
    }
    if (this.squeakGain && this.squeakOsc && this.squeakLfo && this.squeakFilter) {
      if (isCityOne && keys.down && grounded && speed > 18 && !(typeof isCrashed !== 'undefined' && isCrashed)) {
        const squeakPitch = (2720 + speedNorm * 480 + Math.sin(now * 23) * 55) * freqScale;
        const squeakVol = 0.048 + Math.min(0.062, speedNorm * 0.085);
        this.squeakOsc.frequency.setTargetAtTime(squeakPitch, now, 0.03);
        this.squeakFilter.frequency.setTargetAtTime(squeakPitch, now, 0.03);
        this.squeakLfo.frequency.setTargetAtTime(11 + speedNorm * 16, now, 0.04);
        this.squeakGain.gain.setTargetAtTime(squeakVol, now, 0.03);
      } else {
        this.squeakGain.gain.setTargetAtTime(0, now, 0.035);
      }
    }

    // Very subtle forest breeze (kept way down so landings always stand out clearly)
    if (this.windGain && this.windFilter) {
      this.windPhase += dt * 0.45;
      const gust = 0.5 + 0.5 * Math.sin(this.windPhase);
      const windVol = 0.004 + gust * 0.004 + speedNorm * 0.006;
      const windFreq = (190 + gust * 65 + speedNorm * 110) * freqScale;
      this.windGain.gain.setTargetAtTime(windVol, now, 0.15);
      this.windFilter.frequency.setTargetAtTime(windFreq, now, 0.15);
    }

    // Periodic soft birds (daytime) or crickets (nighttime)
    this.ambientTimer -= dt;
    if (this.ambientTimer <= 0) {
      if (tuning.timeOfDay === 'night') {
        this.playCricketChirp();
        this.ambientTimer = 1.6 + Math.random() * 2.8;
      } else {
        this.playBirdChirp();
        this.ambientTimer = 2.4 + Math.random() * 4.4;
      }
    }

    // Subtle freehub coasting ratchet (pedaling sound removed)
    if (!keys.up && b.rear.grounded && speed > 130) {
      const hubInterval = Math.max(0.028, 0.075 - speedNorm * 0.045);
      this.hubAccum += dt;
      if (this.hubAccum >= hubInterval) {
        this.hubAccum = 0;
        this.playHubClick(speedNorm);
      }
    } else {
      this.hubAccum = 0;
    }
  }
};

// Unlock Web Audio on first user interaction & start menu music if on a menu screen
const unlockAudio = () => {
  SoundEngine.init();
  if (typeof isRunning !== 'undefined' && !isRunning) {
    SoundEngine.setMenuMusicActive(true);
  }
};
window.addEventListener('pointerdown', unlockAudio, { once: true });
window.addEventListener('keydown', unlockAudio, { once: true });

