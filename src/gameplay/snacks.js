import * as THREE from 'three';
import { createSimpleToonMaterial } from '../shaders/simpleToon.glsl.js';
import { createLocalBuilder, createBilingualSign } from '../landmarks/landmarkUtils.js';

const _vm4 = new THREE.Matrix4();
const _vnm3 = new THREE.Matrix3();
const _vv = new THREE.Vector3();
const _vn = new THREE.Vector3();
const _vpos = new THREE.Vector3();
const _vscl = new THREE.Vector3();
const _vquat = new THREE.Quaternion();
const _veul = new THREE.Euler(0, 0, 0, 'YXZ');
const _vcol = new THREE.Color();

function mergeVendorParts(parts) {
  const pos = [];
  const norm = [];
  const col = [];
  const em = [];
  const idx = [];

  for (const part of parts) {
    const g = part.geo;
    if (!g.attributes.normal) g.computeVertexNormals();
    _vpos.set(part.x || 0, part.y || 0, part.z || 0);
    _veul.set(part.rx || 0, part.ry || 0, part.rz || 0, 'YXZ');
    _vquat.setFromEuler(_veul);
    _vscl.set(part.sx ?? 1, part.sy ?? 1, part.sz ?? 1);
    _vm4.compose(_vpos, _vquat, _vscl);
    _vnm3.getNormalMatrix(_vm4);

    const pArr = g.attributes.position.array;
    const nArr = g.attributes.normal.array;
    const gIdx = g.index ? g.index.array : null;
    const base = pos.length / 3;
    const vCount = pArr.length / 3;
    const emVal = part.em || 0;
    _vcol.set(part.col);

    for (let i = 0; i < vCount; i++) {
      _vv.set(pArr[i * 3], pArr[i * 3 + 1], pArr[i * 3 + 2]).applyMatrix4(_vm4);
      pos.push(_vv.x, _vv.y, _vv.z);
      _vn.set(nArr[i * 3], nArr[i * 3 + 1], nArr[i * 3 + 2]).applyMatrix3(_vnm3).normalize();
      norm.push(_vn.x, _vn.y, _vn.z);
      col.push(_vcol.r, _vcol.g, _vcol.b);
      em.push(emVal);
    }
    if (gIdx) {
      for (let i = 0; i < gIdx.length; i++) idx.push(base + gIdx[i]);
    } else {
      for (let i = 0; i < vCount; i++) idx.push(base + i);
    }
    g.dispose();
  }

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  out.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('aEmissive', new THREE.Float32BufferAttribute(em, 1));
  out.setIndex(idx);
  out.computeBoundingSphere();
  return out;
}

function buildStallVendor({ x, y, z, yaw, shirt, pants, skin, hair, accent, hasMoustache, propKind, phase, toonMat }) {
  const root = new THREE.Group();
  root.position.set(x, y, z);
  root.rotation.y = yaw;

  const hipY = 0.80;
  const torsoPts = [
    new THREE.Vector2(0.0, -0.06),
    new THREE.Vector2(0.19, -0.055),
    new THREE.Vector2(0.175, 0.14),
    new THREE.Vector2(0.196, 0.34),
    new THREE.Vector2(0.17, 0.44),
    new THREE.Vector2(0.064, 0.48),
  ];

  // Static standing body: legs, torso, shoulders, draped Bengali gamcha/apron, resting left arm
  const bodyParts = [
    // Left & right legs + chappal/sneaker
    { geo: new THREE.CylinderGeometry(0.065, 0.050, 0.40, 10), col: pants, x: -0.09, y: hipY - 0.19, z: 0 },
    { geo: new THREE.CylinderGeometry(0.049, 0.039, 0.37, 10), col: pants, x: -0.09, y: hipY - 0.56, z: 0 },
    { geo: new THREE.CapsuleGeometry(0.040, 0.085, 5, 8), col: '#3a2b20', x: -0.09, y: hipY - 0.77, z: -0.035, rx: Math.PI * 0.5, sx: 1.05, sy: 0.78 },
    { geo: new THREE.CylinderGeometry(0.065, 0.050, 0.40, 10), col: pants, x: 0.09, y: hipY - 0.19, z: 0 },
    { geo: new THREE.CylinderGeometry(0.049, 0.039, 0.37, 10), col: pants, x: 0.09, y: hipY - 0.56, z: 0 },
    { geo: new THREE.CapsuleGeometry(0.040, 0.085, 5, 8), col: '#3a2b20', x: 0.09, y: hipY - 0.77, z: -0.035, rx: Math.PI * 0.5, sx: 1.05, sy: 0.78 },
    // Torso & shoulders
    { geo: new THREE.LatheGeometry(torsoPts, 14), col: shirt, y: hipY, sz: 0.66 },
    { geo: new THREE.CapsuleGeometry(0.052, 0.25, 5, 10), col: shirt, y: hipY + 0.39, rz: Math.PI * 0.5, sy: 0.86, sz: 0.88 },
    // Draped shoulder gamcha / apron
    { geo: new THREE.BoxGeometry(0.095, 0.44, 0.14), col: accent, x: -0.11, y: hipY + 0.24, z: -0.065, rx: 0.04, rz: 0.06 },
    { geo: new THREE.BoxGeometry(0.24, 0.26, 0.035), col: accent, x: 0, y: hipY + 0.05, z: -0.12 },
    // Resting left arm
    { geo: new THREE.SphereGeometry(0.045, 9, 7), col: shirt, x: -0.195, y: hipY + 0.41, z: 0 },
    { geo: new THREE.CylinderGeometry(0.044, 0.036, 0.23, 9), col: shirt, x: -0.20, y: hipY + 0.29, z: -0.02, rx: 0.16 },
    { geo: new THREE.CylinderGeometry(0.034, 0.028, 0.20, 9), col: skin, x: -0.19, y: hipY + 0.13, z: -0.11, rx: 0.78 },
    { geo: new THREE.SphereGeometry(0.032, 7, 6), col: skin, x: -0.18, y: hipY + 0.06, z: -0.19 },
  ];
  const bodyMesh = new THREE.Mesh(mergeVendorParts(bodyParts), toonMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  root.add(bodyMesh);

  // Articulated Head Pivot
  const headPivot = new THREE.Group();
  headPivot.position.set(0, hipY + 0.49, 0);
  root.add(headPivot);

  const headParts = [
    { geo: new THREE.CylinderGeometry(0.046, 0.056, 0.09, 10), col: skin, y: 0.03 },
    { geo: new THREE.SphereGeometry(0.115, 14, 10), col: skin, y: 0.168, z: -0.004, sx: 0.92, sy: 1.07, sz: 0.97 },
    { geo: new THREE.SphereGeometry(0.022, 7, 5), col: skin, x: -0.104, y: 0.165, z: 0.005, sx: 0.45, sy: 0.95, sz: 0.7 },
    { geo: new THREE.SphereGeometry(0.022, 7, 5), col: skin, x: 0.104, y: 0.165, z: 0.005, sx: 0.45, sy: 0.95, sz: 0.7 },
    { geo: new THREE.SphereGeometry(0.120, 14, 9, 0, Math.PI * 2, 0, Math.PI * 0.62), col: hair, y: 0.178, z: 0.008, sx: 0.94, sy: 1.05, sz: 1.02 },
    { geo: new THREE.SphereGeometry(0.082, 10, 7), col: hair, y: 0.138, z: 0.065, sx: 1.02, sy: 0.92, sz: 0.75 },
    { geo: new THREE.SphereGeometry(0.013, 6, 5), col: '#181412', x: -0.038, y: 0.170, z: -0.108 },
    { geo: new THREE.SphereGeometry(0.013, 6, 5), col: '#181412', x: 0.038, y: 0.170, z: -0.108 },
  ];
  if (hasMoustache) {
    headParts.push({ geo: new THREE.CapsuleGeometry(0.011, 0.046, 4, 6), col: hair, x: 0, y: 0.132, z: -0.114, rz: Math.PI * 0.5 });
  }
  const headMesh = new THREE.Mesh(mergeVendorParts(headParts), toonMat);
  headMesh.castShadow = true;
  headPivot.add(headMesh);

  // Articulated Right Serving Arm Pivot (ladling cha or flipping on roll tawa)
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.195, hipY + 0.41, 0);
  root.add(rightArmPivot);

  const armParts = [
    { geo: new THREE.SphereGeometry(0.045, 9, 7), col: shirt, y: 0 },
    { geo: new THREE.CylinderGeometry(0.044, 0.036, 0.23, 9), col: shirt, y: -0.115 },
    { geo: new THREE.CylinderGeometry(0.034, 0.028, 0.21, 9), col: skin, y: -0.30, z: -0.06, rx: 0.62 },
    { geo: new THREE.SphereGeometry(0.032, 7, 6), col: skin, y: -0.39, z: -0.12 },
  ];
  if (propKind === 'ladle') {
    armParts.push(
      { geo: new THREE.CylinderGeometry(0.010, 0.010, 0.26, 7), col: '#b8c0c6', x: 0, y: -0.35, z: -0.24, rx: 1.25 },
      { geo: new THREE.CylinderGeometry(0.048, 0.036, 0.065, 9), col: '#c8cfd4', x: 0, y: -0.39, z: -0.37, rx: 0.1 }
    );
  } else {
    armParts.push(
      { geo: new THREE.CylinderGeometry(0.011, 0.011, 0.24, 7), col: '#5a3a22', x: 0, y: -0.37, z: -0.22, rx: 1.35 },
      { geo: new THREE.BoxGeometry(0.075, 0.012, 0.11), col: '#cbd2d6', x: 0, y: -0.39, z: -0.36, rx: 0.15 }
    );
  }
  const armMesh = new THREE.Mesh(mergeVendorParts(armParts), toonMat);
  armMesh.castShadow = true;
  rightArmPivot.add(armMesh);

  return { root, headPivot, rightArmPivot, baseYaw: yaw, x, z, phase, targetHeadYaw: 0 };
}

/**
 * Builds interactive JU campus snack & tea counters:
 * 1. Milan Da Canteen Outdoor Counter (-113.8, -258.5) just outside AC Canteen's east doorway
 * 2. Green Zone Cha-er Dokan (-136.0, -94.0) — uses existing kiosk built in campusZones.js
 * 3. Aurobindo Tea & Roll Cart (-36.0, 78.5) — cozy cart near Aurobindo lawn edge
 */
export function createCampusSnacks({ terrain, sharedUniforms, toonMat = null }) {
  const mat = toonMat || createSimpleToonMaterial(sharedUniforms, { useEmissive: true });
  const b = createLocalBuilder(0, 0, 0, 0);

  // 1. Milan Da Canteen open-air counter shed (-113.8, -258.5) outside AC Canteen east wall
  const mx = -113.8;
  const mz = -258.5;
  const my = terrain.sampleHeight(mx, mz);
  const mYaw = Math.PI * 0.44;
  const addM = (lu, ly, lv, su, sy, sv, col, em = 0) => {
    const ca = Math.cos(mYaw);
    const sa = Math.sin(mYaw);
    b.addWorldBox(mx + ca * lu + sa * lv, my + ly, mz - sa * lu + ca * lv, su, sy, sv, mYaw, col, em);
  };
  addM(0, 0.52, 0, 4.4, 1.04, 1.8, '#8a4c2d');
  addM(0, 1.08, 0, 4.6, 0.10, 2.0, '#d8ccb6');
  for (const [pu, pv] of [[-1.95, -0.75], [1.95, -0.75], [-1.95, 0.75], [1.95, 0.75]]) {
    addM(pu, 1.65, pv, 0.16, 3.2, 0.16, '#efe5d2');
  }
  addM(0, 3.25, 0, 5.0, 0.22, 2.6, '#873529');
  addM(0, 3.40, 0, 5.2, 0.10, 2.8, '#f1e5ce');
  // Kettle, cha boiler, singara tray, stacked clay bhars & glowing counter lantern
  const kU = -1.35;
  const kV = 0.15;
  b.cyl(mx + Math.cos(mYaw) * kU + Math.sin(mYaw) * kV, my + 1.30, mz - Math.sin(mYaw) * kU + Math.cos(mYaw) * kV, 0.22, 0.24, 0.36, 10, '#c8cfd4');
  addM(0.25, 1.20, 0.15, 0.85, 0.12, 0.55, '#d6963c');
  addM(1.3, 1.24, 0.10, 0.42, 0.22, 0.42, '#b86239');
  addM(-1.6, 2.88, 0.65, 0.22, 0.26, 0.22, '#ffe08d', 1.2);

  // 2. Aurobindo Tea & Roll Cart (-36.0, 78.5)
  const ax = -36.0;
  const az = 78.5;
  const ay = terrain.sampleHeight(ax, az);
  b.box(ax, ay + 0.58, az, 2.4, 0.92, 1.35, '#8c3a2c');
  b.box(ax, ay + 1.08, az, 2.6, 0.08, 1.5, '#d9cdb8');
  for (const [ox, oz] of [[-1.08, -0.56], [1.08, -0.56], [-1.08, 0.56], [1.08, 0.56]]) {
    b.cyl(ax + ox, ay + 1.45, az + oz, 0.055, 0.055, 2.7, 6, '#e8decb');
    if (oz > 0) b.cyl(ax + ox * 0.9, ay + 0.22, az + oz * 1.15, 0.22, 0.22, 0.08, 10, '#22262b', Math.PI * 0.5);
  }
  b.box(ax, ay + 2.82, az, 2.8, 0.16, 1.9, '#b5462b', 0, 0.10);
  b.cyl(ax - 0.5, ay + 1.28, az, 0.16, 0.18, 0.32, 9, '#c2c8ce');
  b.box(ax + 0.45, ay + 1.18, az + 0.1, 0.72, 0.10, 0.46, '#d99a48');
  // Cast-iron roll griddle (tawa)
  b.cyl(ax + 0.05, ay + 1.15, az - 0.12, 0.34, 0.34, 0.04, 12, '#24272c');

  const group = new THREE.Group();
  group.name = 'CampusSnackCounters';

  const mesh = new THREE.Mesh(b.finalizeGeometry(), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'CampusSnacksMesh';
  group.add(mesh);

  // Add animated vendors standing behind each counter
  const ca = Math.cos(mYaw);
  const sa = Math.sin(mYaw);
  const milanVx = mx + ca * 0.0 + sa * -1.28;
  const milanVz = mz - sa * 0.0 + ca * -1.28;
  const gzVx = -135.95;
  const gzVz = -95.22;
  const auroVx = ax;
  const auroVz = az + 1.12;

  const vendors = [
    buildStallVendor({
      x: milanVx,
      y: terrain.sampleHeight(milanVx, milanVz),
      z: milanVz,
      yaw: mYaw + Math.PI,
      shirt: '#ece3d0',
      pants: '#2c323b',
      skin: '#b67d50',
      hair: '#2a221d',
      accent: '#a62d28',
      hasMoustache: true,
      propKind: 'ladle',
      phase: 0.4,
      toonMat: mat,
    }),
    buildStallVendor({
      x: gzVx,
      y: terrain.sampleHeight(gzVx, gzVz),
      z: gzVz,
      yaw: Math.PI,
      shirt: '#c98c35',
      pants: '#3a352f',
      skin: '#a46b42',
      hair: '#1e1916',
      accent: '#f0e7d4',
      hasMoustache: true,
      propKind: 'ladle',
      phase: 2.1,
      toonMat: mat,
    }),
    buildStallVendor({
      x: auroVx,
      y: terrain.sampleHeight(auroVx, auroVz),
      z: auroVz,
      yaw: 0,
      shirt: '#3b617d',
      pants: '#5d5041',
      skin: '#b27a4d',
      hair: '#1e1916',
      accent: '#9e3b2e',
      hasMoustache: false,
      propKind: 'tawa',
      phase: 4.0,
      toonMat: mat,
    }),
  ];
  for (const v of vendors) {
    group.add(v.root);
  }

  group.add(
    createBilingualSign({
      bengali: 'মিলন দার ক্যান্টিন',
      english: 'MILAN DA CANTEEN · CHA',
      width: 4.4,
      height: 0.92,
      cx: mx,
      cy: my,
      cz: mz,
      angleRad: -mYaw,
      u: 0,
      y: 3.72,
      v: 1.25,
      sharedUniforms,
    })
  );

  const spots = [
    { id: 'milan_da', name: 'Milan Da Canteen', snackKind: 'singara', snackLabel: 'Singara', x: mx, z: mz },
    { id: 'greenzone_cha', name: 'Green Zone Cha-er Dokan', snackKind: 'singara', snackLabel: 'Toast & Singara', x: -136.0, z: -94.0 },
    { id: 'aurobindo_cart', name: 'Aurobindo Tea & Roll Cart', snackKind: 'roll', snackLabel: 'Egg Roll', x: ax, z: az },
  ];

  function findNearestCounter(px, pz, maxDist = 4.2) {
    let best = null;
    let bestD = maxDist;
    for (const s of spots) {
      const d = Math.hypot(px - s.x, pz - s.z);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  function serveCha(spot) {
    const s = spot || spots[0];
    return {
      item: 'cha',
      msg: `Served piping hot Matir Bhar Lebu Cha at ${s.name}! (F to sip 3x · Q to toss)`,
    };
  }

  function serveSnack(spot) {
    const s = spot || spots[0];
    if (s.snackKind === 'roll') {
      return {
        item: 'roll',
        msg: `Grabbed a hot flaky Kolkata Egg Roll from ${s.name}! (F to eat 3x · Q to toss)`,
      };
    }
    return {
      item: 'singara',
      msg: `Picked up crisp Singaras in newspaper wrap from ${s.name}! (F to eat 3x · Q to toss)`,
    };
  }

  function update(dt, playerX = 9999, playerZ = 9999) {
    for (let i = 0; i < vendors.length; i++) {
      const v = vendors[i];
      if (dt > 0) v.phase += dt;
      const p = v.phase;
      // Right-arm ladling / flipping motion + subtle weight shift
      v.rightArmPivot.rotation.x = 0.88 + Math.sin(p * 2.2) * 0.14;
      v.rightArmPivot.rotation.z = -0.10 + Math.cos(p * 3.1) * 0.08;
      v.root.rotation.y = v.baseYaw + Math.sin(p * 0.75) * 0.04;

      // Turn head toward approaching player within 9m
      const dx = playerX - v.x;
      const dz = playerZ - v.z;
      const dSq = dx * dx + dz * dz;
      let wantYaw = 0;
      if (dSq < 81 && dSq > 0.25) {
        let diff = Math.atan2(-dx, -dz) - v.baseYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        wantYaw = Math.max(-0.65, Math.min(0.65, diff));
      } else {
        wantYaw = Math.sin(p * 0.55) * 0.10;
      }
      const alpha = dt > 0 ? Math.min(1, dt * 6) : 1;
      v.headPivot.rotation.y += (wantYaw - v.headPivot.rotation.y) * alpha;
      v.headPivot.rotation.x = 0.04 + Math.sin(p * 1.4) * 0.03;
    }
  }

  update(0);

  return {
    group,
    spots,
    vendorCount: vendors.length,
    findNearestCounter,
    serveCha,
    serveSnack,
    update,
  };
}
