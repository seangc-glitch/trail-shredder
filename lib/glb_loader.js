// =========================================================================
// ZERO-DEPENDENCY GLB 2.0 LOADER FOR THREE.JS r128
// Supports embedded JPEG/PNG images, byteStride interleaved Float32/Uint32
// attributes, node matrices/TRS, and Sketchfab PBR roughness/metalness fixes.
// =========================================================================
const GLBLoader = {
  _decodeImage(blob) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = (err) => {
        URL.revokeObjectURL(url);
        reject(err || new Error('Failed to decode embedded GLB image'));
      };
      img.src = url;
    });
  },

  _readAccessorFloats(gltf, binView, binBytes, accIdx, numComp) {
    const acc = gltf.accessors[accIdx];
    const count = acc.count;
    const out = new Float32Array(count * numComp);
    const bv = gltf.bufferViews[acc.bufferView];
    const baseOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);
    const elemBytes = numComp * 4;
    const stride = bv.byteStride || elemBytes;

    if (stride === elemBytes && (baseOffset % 4) === 0) {
      out.set(new Float32Array(binBytes, baseOffset, count * numComp));
      return out;
    }
    for (let i = 0; i < count; i++) {
      const off = baseOffset + i * stride;
      for (let k = 0; k < numComp; k++) {
        out[i * numComp + k] = binView.getFloat32(off + k * 4, true);
      }
    }
    return out;
  },

  _readIndices(gltf, binView, binBytes, accIdx) {
    const acc = gltf.accessors[accIdx];
    const count = acc.count;
    const bv = gltf.bufferViews[acc.bufferView];
    const baseOffset = (bv.byteOffset || 0) + (acc.byteOffset || 0);

    if (acc.componentType === 5125) {
      if ((baseOffset % 4) === 0) return new Uint32Array(binBytes.slice(baseOffset, baseOffset + count * 4));
      const out = new Uint32Array(count);
      for (let i = 0; i < count; i++) out[i] = binView.getUint32(baseOffset + i * 4, true);
      return out;
    }
    if (acc.componentType === 5123) {
      if ((baseOffset % 2) === 0) return new Uint16Array(binBytes.slice(baseOffset, baseOffset + count * 2));
      const out = new Uint16Array(count);
      for (let i = 0; i < count; i++) out[i] = binView.getUint16(baseOffset + i * 2, true);
      return out;
    }
    const out = new Uint16Array(count);
    for (let i = 0; i < count; i++) out[i] = binView.getUint8(baseOffset + i);
    return out;
  },

  async load(url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`GLB HTTP ${res.status} loading ${url}`);
    const arrayBuf = await res.arrayBuffer();
    const header = new DataView(arrayBuf);
    const magic = header.getUint32(0, true);
    const version = header.getUint32(4, true);
    if (magic !== 0x46546C67 || version !== 2) {
      throw new Error(`Invalid GLB header (magic=${magic.toString(16)}, version=${version})`);
    }

    let offset = 12;
    let gltf = null;
    let binBytes = null;
    const totalLen = arrayBuf.byteLength;
    while (offset + 8 <= totalLen) {
      const chunkLen = header.getUint32(offset, true);
      const chunkType = header.getUint32(offset + 4, true);
      offset += 8;
      if (chunkType === 0x4E4F534A) {
        const jsonSlice = new Uint8Array(arrayBuf, offset, chunkLen);
        gltf = JSON.parse(new TextDecoder('utf-8').decode(jsonSlice));
      } else if (chunkType === 0x004E4942) {
        binBytes = arrayBuf.slice(offset, offset + chunkLen);
      }
      offset += chunkLen;
    }
    if (!gltf || !binBytes) throw new Error('GLB missing JSON or BIN chunk');
    const binView = new DataView(binBytes);

    // Decode all embedded JPEG/PNG images in parallel
    const images = await Promise.all((gltf.images || []).map(async (im) => {
      if (im.bufferView === undefined) return null;
      const bv = gltf.bufferViews[im.bufferView];
      const slice = new Uint8Array(binBytes, bv.byteOffset || 0, bv.byteLength);
      const blob = new Blob([slice], { type: im.mimeType || 'image/png' });
      try {
        return await this._decodeImage(blob);
      } catch (_e) {
        return null;
      }
    }));

    const makeTex = (texIdx, isSRGB) => {
      if (texIdx === undefined || !gltf.textures || !gltf.textures[texIdx]) return null;
      const tDef = gltf.textures[texIdx];
      const img = images[tDef.source];
      if (!img) return null;
      const tex = new THREE.Texture(img);
      tex.flipY = false;
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.anisotropy = 4;
      if (isSRGB && THREE.sRGBEncoding) tex.encoding = THREE.sRGBEncoding;
      else if (THREE.LinearEncoding) tex.encoding = THREE.LinearEncoding;
      tex.needsUpdate = true;
      return tex;
    };

    // Build Three.js PBR materials with Sketchfab export roughness/black-void fixes
    const materials = (gltf.materials || []).map((gMat) => {
      const pbr = gMat.pbrMetallicRoughness || {};
      const params = {
        side: gMat.doubleSided ? THREE.DoubleSide : THREE.FrontSide
      };
      const hasBaseTex = pbr.baseColorTexture !== undefined;
      const hasMRTex = pbr.metallicRoughnessTexture !== undefined;

      if (hasBaseTex) {
        const map = makeTex(pbr.baseColorTexture.index, true);
        if (map) params.map = map;
      }

      if (Array.isArray(pbr.baseColorFactor)) {
        const f = pbr.baseColorFactor;
        const c = new THREE.Color().setRGB(f[0], f[1], f[2]);
        // Lift pure black untextured parts slightly so hubs, spokes, and cables shade cleanly
        if (!params.map && f[0] < 0.005 && f[1] < 0.005 && f[2] < 0.005) {
          c.setHex(0x161a20);
        }
        params.color = c;
      } else {
        params.color = new THREE.Color(0xffffff);
      }

      if (gMat.alphaMode === 'MASK') {
        params.alphaTest = (typeof gMat.alphaCutoff === 'number') ? gMat.alphaCutoff : 0.5;
      } else if (gMat.alphaMode === 'BLEND') {
        params.transparent = true;
        params.depthWrite = false;
      }

      if (hasMRTex) {
        const mrTex = makeTex(pbr.metallicRoughnessTexture.index, false);
        if (mrTex) {
          params.roughnessMap = mrTex;
          params.metalnessMap = mrTex;
        }
        params.roughness = (pbr.roughnessFactor === undefined || pbr.roughnessFactor === 0)
          ? 0.85
          : Math.max(0.20, pbr.roughnessFactor);
        params.metalness = (pbr.metallicFactor === undefined)
          ? 0.85
          : pbr.metallicFactor;
      } else {
        params.roughness = Math.max(0.24, pbr.roughnessFactor !== undefined ? pbr.roughnessFactor : 0.55);
        params.metalness = (pbr.metallicFactor !== undefined) ? pbr.metallicFactor : 0.35;
      }

      if (gMat.normalTexture !== undefined) {
        const nMap = makeTex(gMat.normalTexture.index, false);
        if (nMap) params.normalMap = nMap;
      }

      const mat = new THREE.MeshStandardMaterial(params);
      mat.name = gMat.name || '';
      return mat;
    });

    const defaultMat = new THREE.MeshStandardMaterial({ color: 0x888888, roughness: 0.5, metalness: 0.3 });

    // Build Three.js BufferGeometries per mesh
    const meshObjs = (gltf.meshes || []).map((gMesh) => {
      const prims = gMesh.primitives || [];
      return prims.map((pr) => {
        const geo = new THREE.BufferGeometry();
        if (pr.attributes.POSITION !== undefined) {
          const pos = this._readAccessorFloats(gltf, binView, binBytes, pr.attributes.POSITION, 3);
          geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        }
        if (pr.attributes.NORMAL !== undefined) {
          const norm = this._readAccessorFloats(gltf, binView, binBytes, pr.attributes.NORMAL, 3);
          geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
        }
        if (pr.attributes.TEXCOORD_0 !== undefined) {
          const uv = this._readAccessorFloats(gltf, binView, binBytes, pr.attributes.TEXCOORD_0, 2);
          geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
        }
        if (pr.indices !== undefined) {
          const idx = this._readIndices(gltf, binView, binBytes, pr.indices);
          geo.setIndex(new THREE.BufferAttribute(idx, 1));
        }
        if (!geo.attributes.normal) geo.computeVertexNormals();
        const mat = (pr.material !== undefined && materials[pr.material]) ? materials[pr.material] : defaultMat;
        return { geo, mat };
      });
    });

    // Build full node hierarchy preserving matrices / TRS
    const buildNode = (nodeIdx, parentName = '') => {
      const gNode = gltf.nodes[nodeIdx];
      const grp = new THREE.Group();
      grp.name = gNode.name || `node_${nodeIdx}`;
      if (Array.isArray(gNode.matrix) && gNode.matrix.length === 16) {
        const mat4 = new THREE.Matrix4().fromArray(gNode.matrix);
        mat4.decompose(grp.position, grp.quaternion, grp.scale);
      } else {
        if (Array.isArray(gNode.translation)) grp.position.set(gNode.translation[0], gNode.translation[1], gNode.translation[2]);
        if (Array.isArray(gNode.rotation)) grp.quaternion.set(gNode.rotation[0], gNode.rotation[1], gNode.rotation[2], gNode.rotation[3]);
        if (Array.isArray(gNode.scale)) grp.scale.set(gNode.scale[0], gNode.scale[1], gNode.scale[2]);
      }

      if (gNode.mesh !== undefined && meshObjs[gNode.mesh]) {
        const primList = meshObjs[gNode.mesh];
        for (let i = 0; i < primList.length; i++) {
          const { geo, mat } = primList[i];
          const mesh = new THREE.Mesh(geo, mat);
          mesh.name = gNode.name || `mesh_${gNode.mesh}_${i}`;
          mesh.userData.glbNodeName = parentName || grp.name;
          mesh.userData.glbMatName = mat.name || '';
          mesh.frustumCulled = false;
          grp.add(mesh);
        }
      }

      if (Array.isArray(gNode.children)) {
        for (let i = 0; i < gNode.children.length; i++) {
          grp.add(buildNode(gNode.children[i], grp.name));
        }
      }
      return grp;
    };

    const root = new THREE.Group();
    const sceneIdx = gltf.scene !== undefined ? gltf.scene : 0;
    const gScene = gltf.scenes[sceneIdx];
    (gScene.nodes || []).forEach((nIdx) => root.add(buildNode(nIdx, '')));
    root.updateMatrixWorld(true);
    return { scene: root, gltf };
  }
};
