import * as THREE from 'three';
import { LIGHTING_GLSL, LIGHTING_UNIFORM_DECLS } from '../shaders/lighting.glsl.js';

function appendGeo(buf, geo, matrix, colorHex, crownFactor) {
  geo.applyMatrix4(matrix);
  const pos = geo.attributes.position.array;
  const norm = geo.attributes.normal.array;
  const idx = geo.index ? geo.index.array : null;
  const col = new THREE.Color(colorHex);
  const base = buf.pos.length / 3;
  const count = pos.length / 3;

  for (let i = 0; i < count; i++) {
    buf.pos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    buf.norm.push(norm[i * 3], norm[i * 3 + 1], norm[i * 3 + 2]);
    buf.col.push(col.r, col.g, col.b);
    buf.crown.push(crownFactor);
  }
  if (idx) {
    for (let i = 0; i < idx.length; i++) buf.idx.push(base + idx[i]);
  } else {
    for (let i = 0; i < count; i++) buf.idx.push(base + i);
  }
  geo.dispose();
}

function addBranch(buf, x0, y0, z0, x1, y1, z1, r0, r1, segs, colorHex) {
  const start = new THREE.Vector3(x0, y0, z0);
  const end = new THREE.Vector3(x1, y1, z1);
  const dir = end.clone().sub(start);
  const len = dir.length();
  if (len < 0.05) return;
  const mid = start.clone().addScaledVector(dir, 0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
  const geo = new THREE.CylinderGeometry(r1, r0, len, segs, 1);
  appendGeo(buf, geo, m, colorHex, -1.0); // -1 = rigid bark
}

function addLeafCluster(buf, cx, cy, cz, rx, ry, rz, colorHex, crownCenterY, detail = 1) {
  const geo = new THREE.IcosahedronGeometry(1.0, detail);
  // Subtle organic squash/tilt so foliage clusters read as layered painted boughs
  const pos = geo.attributes.position.array;
  for (let i = 0; i < pos.length; i += 3) {
    const px = pos[i] * rx;
    const py = pos[i + 1] * ry;
    const pz = pos[i + 2] * rz;
    pos[i] = px;
    pos[i + 1] = py;
    pos[i + 2] = pz;
  }
  geo.computeVertexNormals();
  const m = new THREE.Matrix4().makeTranslation(cx, cy, cz);
  const crownFactor = Math.max(0.15, Math.min(1.0, (cy - crownCenterY * 0.65) / 3.2));
  appendGeo(buf, geo, m, colorHex, crownFactor);
}

function buildBanyanPrototype(far = false) {
  const buf = { pos: [], norm: [], col: [], crown: [], idx: [] };
  const bark = '#574233';
  addBranch(buf, 0, 0, 0, 0, 2.7, 0, 0.42, 0.28, far ? 5 : 7, bark);
  addBranch(buf, 0, 2.4, 0, 2.1, 4.4, 1.0, 0.20, 0.09, 5, bark);
  addBranch(buf, 0, 2.5, 0, -2.0, 4.3, 1.3, 0.20, 0.09, 5, bark);
  addBranch(buf, 0, 2.4, 0, 0.4, 4.6, -2.2, 0.20, 0.09, 5, bark);
  if (!far) {
    addBranch(buf, 0, 2.6, 0, -1.3, 4.7, -1.4, 0.16, 0.08, 5, bark);
  }

  const greens = ['#3f7836', '#4d8a3f', '#5e9c49', '#6bab4f'];
  const clusters = far
    ? [
        [0, 5.4, 0, 3.6, 2.0, 3.4, greens[1]],
        [2.0, 4.6, 0.8, 2.5, 1.5, 2.4, greens[2]],
        [-1.8, 4.5, -1.1, 2.5, 1.5, 2.4, greens[0]],
      ]
    : [
        [0, 5.8, 0, 3.2, 1.8, 3.0, greens[2]],
        [2.4, 4.8, 1.1, 2.5, 1.4, 2.4, greens[1]],
        [-2.3, 4.7, 1.3, 2.4, 1.4, 2.3, greens[0]],
        [0.5, 5.0, -2.5, 2.6, 1.4, 2.4, greens[1]],
        [-1.6, 5.1, -1.6, 2.3, 1.4, 2.2, greens[3]],
        [1.4, 6.3, -0.5, 2.2, 1.3, 2.1, greens[3]],
        [-0.9, 6.2, 0.9, 2.1, 1.2, 2.1, greens[2]],
      ];

  for (const [cx, cy, cz, rx, ry, rz, col] of clusters) {
    addLeafCluster(buf, cx, cy, cz, rx, ry, rz, col, 4.2, far ? 0 : 1);
  }
  return finalizeTreeGeometry(buf);
}

function buildNeemPrototype(far = false) {
  const buf = { pos: [], norm: [], col: [], crown: [], idx: [] };
  const bark = '#5a4838';
  addBranch(buf, 0, 0, 0, 0, 3.4, 0, 0.28, 0.19, far ? 5 : 6, bark);
  addBranch(buf, 0, 3.1, 0, 1.2, 5.6, 0.7, 0.14, 0.06, 4, bark);
  addBranch(buf, 0, 3.2, 0, -1.1, 5.5, -0.8, 0.14, 0.06, 4, bark);
  if (!far) {
    addBranch(buf, 0, 3.0, 0, -0.3, 5.4, 1.2, 0.12, 0.06, 4, bark);
  }

  const greens = ['#447c3a', '#558e44', '#67a14f', '#75ad58'];
  const clusters = far
    ? [
        [0, 6.4, 0, 2.7, 2.4, 2.7, greens[1]],
        [1.1, 5.6, 0.5, 1.9, 1.5, 1.9, greens[2]],
      ]
    : [
        [0, 7.2, 0, 2.4, 1.9, 2.4, greens[2]],
        [1.4, 6.0, 0.8, 1.9, 1.5, 1.9, greens[1]],
        [-1.3, 6.1, -0.9, 2.0, 1.5, 1.9, greens[0]],
        [-0.4, 5.8, 1.4, 1.8, 1.4, 1.8, greens[2]],
        [0.8, 6.6, -1.2, 1.8, 1.4, 1.8, greens[3]],
        [-0.7, 7.8, 0.4, 1.6, 1.3, 1.6, greens[3]],
      ];

  for (const [cx, cy, cz, rx, ry, rz, col] of clusters) {
    addLeafCluster(buf, cx, cy, cz, rx, ry, rz, col, 5.0, far ? 0 : 1);
  }
  return finalizeTreeGeometry(buf);
}

function buildKrishnachuraPrototype(far = false) {
  const buf = { pos: [], norm: [], col: [], crown: [], idx: [] };
  const bark = '#59493b';
  addBranch(buf, 0, 0, 0, 0, 2.5, 0, 0.30, 0.21, far ? 5 : 6, bark);
  addBranch(buf, 0, 2.3, 0, 2.2, 4.3, 0.8, 0.15, 0.07, 4, bark);
  addBranch(buf, 0, 2.4, 0, -2.0, 4.4, 1.0, 0.15, 0.07, 4, bark);
  addBranch(buf, 0, 2.3, 0, 0.2, 4.4, -2.1, 0.15, 0.07, 4, bark);

  // Broad umbrella of fern-green cushions topped with glowing crimson-orange flowers
  const clusters = far
    ? [
        [0, 4.9, 0, 3.4, 1.3, 3.4, '#4e8a3d'],
        [0.3, 5.6, -0.2, 2.9, 1.0, 2.9, '#de4b2b'],
      ]
    : [
        [0, 4.9, 0, 3.0, 1.15, 3.0, '#4c863c'],
        [2.2, 4.6, 0.9, 2.2, 1.0, 2.1, '#589444'],
        [-2.0, 4.7, 1.0, 2.2, 1.0, 2.1, '#488239'],
        [0.2, 4.7, -2.1, 2.2, 1.0, 2.1, '#538e41'],
        [0.1, 5.7, 0.1, 2.5, 0.95, 2.5, '#d94829'],
        [1.8, 5.3, 0.8, 1.9, 0.85, 1.8, '#e86432'],
        [-1.6, 5.4, 0.7, 1.8, 0.85, 1.8, '#cf3e24'],
        [0.2, 5.4, -1.7, 1.8, 0.85, 1.8, '#e55c2e'],
      ];

  for (const [cx, cy, cz, rx, ry, rz, col] of clusters) {
    addLeafCluster(buf, cx, cy, cz, rx, ry, rz, col, 4.1, far ? 0 : 1);
  }
  return finalizeTreeGeometry(buf);
}

function buildRoyalPalmPrototype(far = false) {
  const buf = { pos: [], norm: [], col: [], crown: [], idx: [] };
  // Pale smooth ringed trunk + green crownshaft (matches auro_1 & auro_3)
  addBranch(buf, 0, 0, 0, 0.08, 7.6, 0.04, 0.28, 0.19, far ? 5 : 7, '#a79e8d');
  addBranch(buf, 0.08, 7.6, 0.04, 0.1, 8.9, 0.05, 0.21, 0.16, far ? 5 : 7, '#4c823d');

  const frondCount = far ? 6 : 10;
  for (let i = 0; i < frondCount; i++) {
    const ang = (i / frondCount) * Math.PI * 2 + (i % 2) * 0.18;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const tilt = i % 2 === 0 ? 0.25 : -0.1;
    const len = far ? 2.5 : 2.9;

    // Two-segment arched frond ribbon
    const p0 = [0.1, 8.85, 0.05];
    const p1 = [0.1 + ca * len * 0.55, 9.25 + tilt * 0.5, 0.05 + sa * len * 0.55];
    const p2 = [0.1 + ca * len, 8.2 + tilt * 0.4, 0.05 + sa * len];

    for (const [a, b, wA, wB, col, cf] of [
      [p0, p1, 0.36, 0.46, '#4d8a3d', 0.6],
      [p1, p2, 0.44, 0.14, '#64a34b', 1.0],
    ]) {
      const nx = -sa, nz = ca;
      const base = buf.pos.length / 3;
      const pts = [
        [a[0] - nx * wA, a[1], a[2] - nz * wA],
        [a[0] + nx * wA, a[1], a[2] + nz * wA],
        [b[0] + nx * wB, b[1], b[2] + nz * wB],
        [b[0] - nx * wB, b[1], b[2] - nz * wB],
      ];
      const c = new THREE.Color(col);
      for (const [vx, vy, vz] of pts) {
        buf.pos.push(vx, vy, vz);
        buf.norm.push(ca * 0.25, 0.94, sa * 0.25);
        buf.col.push(c.r, c.g, c.b);
        buf.crown.push(cf);
      }
      buf.idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  return finalizeTreeGeometry(buf);
}

function finalizeTreeGeometry(buf) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(buf.col, 3));
  geo.setAttribute('aCrown', new THREE.Float32BufferAttribute(buf.crown, 1));
  geo.setIndex(buf.idx);
  geo.computeBoundingSphere();
  return geo;
}

function createTreeMaterial(sharedUniforms, doubleSided = false) {
  const uniforms = Object.assign(
    THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    sharedUniforms
  );

  return new THREE.ShaderMaterial({
    lights: true,
    side: doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    uniforms,
    vertexShader: /* glsl */ `
      #include <common>
      #include <shadowmap_pars_vertex>

      attribute vec3 aColor;
      attribute float aCrown;
      attribute vec3 aInstTint;
      uniform float uTime;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vColor;
      varying float vCrown;

      void main() {
        vec4 instOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        vec3 p = position;
        if (aCrown > 0.0) {
          float phase = instOrigin.x * 0.19 + instOrigin.z * 0.23;
          float rustle = sin(uTime * 1.45 + phase + position.y * 0.4) * 0.08 * aCrown;
          p.x += rustle;
          p.z += cos(uTime * 1.15 + phase) * 0.06 * aCrown;
        }

        vec4 worldPosition = instanceMatrix * vec4(p, 1.0);
        vec3 transformedNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);

        vWorldPos = worldPosition.xyz;
        vWorldNormal = normalize(mat3(instanceMatrix) * normal);
        vColor = aCrown > 0.0 ? aColor * aInstTint : aColor;
        vCrown = aCrown;

        #include <shadowmap_vertex>
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <packing>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>

      ${LIGHTING_UNIFORM_DECLS}
      ${LIGHTING_GLSL}

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vColor;
      varying float vCrown;

      float sampleSunShadow() {
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec4 sc = vDirectionalShadowCoord[0];
          vec2 suv = sc.xy / max(sc.w, 1e-4);
          float edge = max(abs(suv.x - 0.5), abs(suv.y - 0.5)) * 2.0;
          float rimFade = smoothstep(0.84, 1.0, edge);
          float sh = getShadow(
            directionalShadowMap[0],
            directionalLightShadows[0].shadowMapSize,
            directionalLightShadows[0].shadowIntensity,
            directionalLightShadows[0].shadowBias,
            directionalLightShadows[0].shadowRadius,
            sc
          );
          return mix(sh, 1.0, rimFade);
        #else
          return 1.0;
        #endif
      }

      void main() {
        vec3 n = normalize(vWorldNormal);
        float dab = smoothValueNoise(vWorldPos.xz * 0.9 + vWorldPos.yy * 0.7);
        vec3 albedo = vColor * (0.90 + dab * 0.20);

        if (vCrown > 0.0) {
          // 3-tone crown shading: darker cool heart, mid-tone, brighter sunlit rim
          float rim = pow(max(0.0, dot(n, uSunDir)), 1.6);
          albedo *= mix(0.68, 1.12, clamp(vCrown * 0.75 + rim * 0.35, 0.0, 1.0));
        }

        float shadow = mix(0.45, 1.0, sampleSunShadow());
        vec3 litCol = twoTone(albedo, n, shadow);
        vec3 finalCol = applyFog(litCol, vWorldPos);

        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function buildPlanterRingGeo() {
  const geo = new THREE.CylinderGeometry(1.05, 1.12, 0.42, 12);
  geo.translate(0, 0.21, 0);
  const pos = geo.attributes.position.array;
  const col = new Float32Array(pos.length);
  const crown = new Float32Array(pos.length / 3).fill(-1.0);
  const brick = new THREE.Color('#8f382e');
  for (let i = 0; i < pos.length; i += 3) {
    col[i] = brick.r;
    col[i + 1] = brick.g;
    col[i + 2] = brick.b;
  }
  geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
  geo.setAttribute('aCrown', new THREE.BufferAttribute(crown, 1));
  return geo;
}

export function buildCampusTrees(pack, terrain, sharedUniforms, detailScale = 1.0) {
  const trees = pack.world.trees || [];
  const group = new THREE.Group();
  group.name = 'CampusTrees';
  if (trees.length === 0) return { group, updateLOD() {} };

  const nearMat = createTreeMaterial(sharedUniforms, false);
  const palmMat = createTreeMaterial(sharedUniforms, true);
  const farMat = createTreeMaterial(sharedUniforms, true);

  const nearProtos = [
    buildBanyanPrototype(false),
    buildNeemPrototype(false),
    buildKrishnachuraPrototype(false),
    buildRoyalPalmPrototype(false),
  ];
  const farProtos = [
    buildBanyanPrototype(true),
    buildNeemPrototype(true),
    buildKrishnachuraPrototype(true),
    buildRoyalPalmPrototype(true),
  ];

  // Prepare per-species lists and deterministic instance tints + matrices
  const bySpecies = [[], [], [], []];
  const planters = [];
  const dummy = new THREE.Object3D();
  const cTmp = new THREE.Color();

  for (const t of trees) {
    const y = terrain.sampleHeight(t.x, t.z);
    const yaw = ((t.seed % 360) * Math.PI) / 180;
    dummy.position.set(t.x, y, t.z);
    dummy.rotation.set(0, yaw, 0);
    dummy.scale.set(t.scale, t.scale, t.scale);
    dummy.updateMatrix();

    const hueShift = ((t.seed % 100) / 100 - 0.5) * 0.06;
    const valScale = 0.88 + ((Math.floor(t.seed / 10) % 100) / 100) * 0.24;
    cTmp.setRGB(valScale + hueShift * 0.4, valScale, valScale - hueShift * 0.3);

    bySpecies[t.species % 4].push({
      x: t.x,
      z: t.z,
      matrix: dummy.matrix.clone(),
      tint: [cTmp.r, cTmp.g, cTmp.b],
    });

    if (t.planter) {
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      planters.push(dummy.matrix.clone());
    }
  }

  // Create paired near/far InstancedMeshes per species
  const speciesPairs = bySpecies.map((items, sp) => {
    const maxCount = Math.max(1, items.length);
    const nearGeo = nearProtos[sp];
    const farGeo = farProtos[sp];

    const nearTint = new THREE.InstancedBufferAttribute(new Float32Array(maxCount * 3), 3);
    const farTint = new THREE.InstancedBufferAttribute(new Float32Array(maxCount * 3), 3);
    nearGeo.setAttribute('aInstTint', nearTint);
    farGeo.setAttribute('aInstTint', farTint);

    const nearMesh = new THREE.InstancedMesh(nearGeo, sp === 3 ? palmMat : nearMat, maxCount);
    nearMesh.castShadow = true;
    nearMesh.receiveShadow = true;
    nearMesh.frustumCulled = false;
    nearMesh.name = `TreesNear_sp${sp}`;

    const farMesh = new THREE.InstancedMesh(farGeo, farMat, maxCount);
    farMesh.castShadow = false;
    farMesh.receiveShadow = true;
    farMesh.frustumCulled = false;
    farMesh.name = `TreesFar_sp${sp}`;

    group.add(nearMesh);
    group.add(farMesh);

    return { items, nearMesh, farMesh, nearTint, farTint };
  });

  // Circular oxblood-red brick tree planters along campus roads
  if (planters.length > 0) {
    const planterGeo = buildPlanterRingGeo();
    const pTint = new THREE.InstancedBufferAttribute(new Float32Array(planters.length * 3).fill(1.0), 3);
    planterGeo.setAttribute('aInstTint', pTint);
    const planterMesh = new THREE.InstancedMesh(planterGeo, nearMat, planters.length);
    planterMesh.castShadow = true;
    planterMesh.receiveShadow = true;
    planterMesh.frustumCulled = false;
    planterMesh.name = 'RoadTreePlanters';
    for (let i = 0; i < planters.length; i++) {
      planterMesh.setMatrixAt(i, planters[i]);
    }
    planterMesh.instanceMatrix.needsUpdate = true;
    group.add(planterMesh);
  }

  const nearRadius = 155.0 * Math.sqrt(detailScale);
  const nearR2 = nearRadius * nearRadius;
  let lastCamX = Infinity;
  let lastCamZ = Infinity;

  function updateLOD(camX, camZ, force = false) {
    const moved = Math.hypot(camX - lastCamX, camZ - lastCamZ);
    if (!force && moved < 25.0) return;
    lastCamX = camX;
    lastCamZ = camZ;

    for (const pair of speciesPairs) {
      let nIdx = 0;
      let fIdx = 0;
      for (const item of pair.items) {
        const dx = item.x - camX;
        const dz = item.z - camZ;
        if (dx * dx + dz * dz < nearR2) {
          pair.nearMesh.setMatrixAt(nIdx, item.matrix);
          pair.nearTint.setXYZ(nIdx, item.tint[0], item.tint[1], item.tint[2]);
          nIdx++;
        } else {
          pair.farMesh.setMatrixAt(fIdx, item.matrix);
          pair.farTint.setXYZ(fIdx, item.tint[0], item.tint[1], item.tint[2]);
          fIdx++;
        }
      }
      pair.nearMesh.count = nIdx;
      pair.nearMesh.instanceMatrix.needsUpdate = true;
      pair.nearTint.needsUpdate = true;
      pair.farMesh.count = fIdx;
      pair.farMesh.instanceMatrix.needsUpdate = true;
      pair.farTint.needsUpdate = true;
    }
  }

  return { group, updateLOD };
}
