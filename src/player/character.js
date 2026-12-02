import * as THREE from 'three';
import { createSimpleToonMaterial } from '../shaders/simpleToon.glsl.js';

export const AVATAR_STORAGE_KEY = 'ju_avatar_v1';

export const DEFAULT_AVATAR = {
  skin: '#be8356',
  hair: '#1a1615',
  top: '#b3432b',
  bottom: '#2a3342',
  shoes: '#ece6da',
  bag: '#7a4f2d',
  style: 'kurta',
  glasses: true,
  jhola: true,
};

export function loadSavedAvatar() {
  try {
    const raw = localStorage.getItem(AVATAR_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_AVATAR };
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_AVATAR, ...parsed };
  } catch {
    return { ...DEFAULT_AVATAR };
  }
}

export function saveAvatar(cfg) {
  try {
    localStorage.setItem(AVATAR_STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // Ignore storage unavailability
  }
}

export function makePartGeo(baseGeo, colorHex, emissive = 0, tx = 0, ty = 0, tz = 0) {
  const geo = baseGeo;
  if (tx !== 0 || ty !== 0 || tz !== 0) {
    geo.translate(tx, ty, tz);
  }
  const count = geo.attributes.position.count;
  const cols = new Float32Array(count * 3);
  const ems = new Float32Array(count);
  const c = new THREE.Color(colorHex);
  for (let i = 0; i < count; i++) {
    cols[i * 3] = c.r;
    cols[i * 3 + 1] = c.g;
    cols[i * 3 + 2] = c.b;
    ems[i] = emissive;
  }
  geo.setAttribute('aColor', new THREE.BufferAttribute(cols, 3));
  geo.setAttribute('aEmissive', new THREE.BufferAttribute(ems, 1));
  return geo;
}

const _m4 = new THREE.Matrix4();
const _nm3 = new THREE.Matrix3();
const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _eul = new THREE.Euler(0, 0, 0, 'YXZ');
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _col = new THREE.Color();

function mergeParts(parts) {
  const pos = [];
  const norm = [];
  const col = [];
  const em = [];
  const idx = [];

  for (const part of parts) {
    const g = part.geo;
    if (!g.attributes.normal) g.computeVertexNormals();

    _pos.set(part.x || 0, part.y || 0, part.z || 0);
    _eul.set(part.rx || 0, part.ry || 0, part.rz || 0, 'YXZ');
    _quat.setFromEuler(_eul);
    _scl.set(part.sx ?? 1, part.sy ?? 1, part.sz ?? 1);
    _m4.compose(_pos, _quat, _scl);
    _nm3.getNormalMatrix(_m4);

    const pArr = g.attributes.position.array;
    const nArr = g.attributes.normal.array;
    const gIdx = g.index ? g.index.array : null;
    const base = pos.length / 3;
    const vCount = pArr.length / 3;
    const emVal = part.em || 0;
    _col.set(part.col);

    for (let i = 0; i < vCount; i++) {
      _v.set(pArr[i * 3], pArr[i * 3 + 1], pArr[i * 3 + 2]).applyMatrix4(_m4);
      pos.push(_v.x, _v.y, _v.z);

      _n.set(nArr[i * 3], nArr[i * 3 + 1], nArr[i * 3 + 2]).applyMatrix3(_nm3).normalize();
      norm.push(_n.x, _n.y, _n.z);

      col.push(_col.r, _col.g, _col.b);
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

function addPart(parent, geo, mat, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

function createTorsoLathe(style) {
  // Profile points from hem to collar base (Y relative to torsoGroup origin at waist/hips)
  const pts = style === 'kurta'
    ? [
        new THREE.Vector2(0.0, -0.07),
        new THREE.Vector2(0.195, -0.065),
        new THREE.Vector2(0.190, 0.0),
        new THREE.Vector2(0.168, 0.14),
        new THREE.Vector2(0.184, 0.28),
        new THREE.Vector2(0.194, 0.39),
        new THREE.Vector2(0.172, 0.45),
        new THREE.Vector2(0.110, 0.475),
        new THREE.Vector2(0.062, 0.49),
      ]
    : [
        new THREE.Vector2(0.0, 0.0),
        new THREE.Vector2(0.165, 0.005),
        new THREE.Vector2(0.162, 0.14),
        new THREE.Vector2(0.184, 0.28),
        new THREE.Vector2(0.194, 0.39),
        new THREE.Vector2(0.172, 0.45),
        new THREE.Vector2(0.110, 0.475),
        new THREE.Vector2(0.062, 0.49),
      ];
  return new THREE.LatheGeometry(pts, 16);
}

function damp(cur, target, lambda, dt) {
  if (dt <= 0) return target;
  const k = 1 - Math.exp(-lambda * dt);
  return cur + (target - cur) * k;
}

/**
 * Organic sculpted JU student character (~14 bone draw calls), facing -Z.
 * Supports smooth blended modes: 'idle' | 'walk' | 'sprint' | 'bike' | 'adda'
 */
export function createPlayerCharacter(sharedUniforms, initialConfig = loadSavedAvatar()) {
  const toonMat = createSimpleToonMaterial(sharedUniforms, { useEmissive: true });
  const smokeMat = new THREE.MeshBasicMaterial({
    color: '#ebe7de',
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
  });

  const root = new THREE.Group();
  root.name = 'PlayerCharacter';

  const hipsGroup = new THREE.Group();
  root.add(hipsGroup);

  const torsoGroup = new THREE.Group();
  const jholaPivot = new THREE.Group();
  const headGroup = new THREE.Group();
  const leftLegPivot = new THREE.Group();
  const leftKneePivot = new THREE.Group();
  const leftFootPivot = new THREE.Group();
  const rightLegPivot = new THREE.Group();
  const rightKneePivot = new THREE.Group();
  const rightFootPivot = new THREE.Group();
  const leftArmPivot = new THREE.Group();
  const leftElbowPivot = new THREE.Group();
  const rightArmPivot = new THREE.Group();
  const rightElbowPivot = new THREE.Group();
  const cigGroup = new THREE.Group();
  const heldGroup = new THREE.Group();
  const chaPropGroup = new THREE.Group();
  const singaraPropGroup = new THREE.Group();
  const rollPropGroup = new THREE.Group();

  const smokePuffs = [];
  const teaSteamPuffs = [];
  const disposableGeos = [];
  let heldItem = null;
  let sipTimer = 0;
  let steamPhase = 0;
  let currentCfg = { ...DEFAULT_AVATAR, ...initialConfig };

  function clearGroupMeshes(group) {
    for (let i = group.children.length - 1; i >= 0; i--) {
      const ch = group.children[i];
      if (ch.isMesh) {
        group.remove(ch);
      }
    }
  }

  function buildBody(cfg) {
    currentCfg = { ...DEFAULT_AVATAR, ...cfg };
    for (const g of disposableGeos) g.dispose();
    disposableGeos.length = 0;

    for (const g of [
      hipsGroup,
      torsoGroup,
      jholaPivot,
      headGroup,
      leftLegPivot,
      leftKneePivot,
      leftFootPivot,
      rightLegPivot,
      rightKneePivot,
      rightFootPivot,
      leftArmPivot,
      leftElbowPivot,
      rightArmPivot,
      rightElbowPivot,
      cigGroup,
      heldGroup,
      chaPropGroup,
      singaraPropGroup,
      rollPropGroup,
    ]) {
      clearGroupMeshes(g);
    }
    smokePuffs.length = 0;
    teaSteamPuffs.length = 0;

    const regMerged = (parts) => {
      const out = mergeParts(parts);
      disposableGeos.push(out);
      return out;
    };

    hipsGroup.position.set(0, 0.855, 0);

    // Sculpted pelvis
    addPart(
      hipsGroup,
      regMerged([
        { geo: new THREE.SphereGeometry(0.145, 14, 10), col: cfg.bottom, x: 0, y: 0.02, z: 0, sx: 1.08, sy: 0.62, sz: 0.72 },
      ]),
      toonMat
    );

    // Sculpted Torso + rounded shoulders + collar + strap
    torsoGroup.position.set(0, 0.04, 0);
    hipsGroup.add(torsoGroup);
    const torsoParts = [
      { geo: createTorsoLathe(cfg.style), col: cfg.top, x: 0, y: 0, z: 0, sx: 1.0, sy: 1.0, sz: 0.64 },
      { geo: new THREE.CapsuleGeometry(0.052, 0.25, 6, 12), col: cfg.top, x: 0, y: 0.395, z: 0, rz: Math.PI * 0.5, sx: 1.0, sy: 0.86, sz: 0.86 },
    ];
    if (cfg.style === 'kurta') {
      torsoParts.push({ geo: new THREE.CylinderGeometry(0.068, 0.074, 0.046, 14), col: '#ede4d3', x: 0, y: 0.495, z: -0.004 });
      torsoParts.push({ geo: new THREE.CapsuleGeometry(0.011, 0.14, 4, 8), col: '#ede4d3', x: 0, y: 0.39, z: -0.118 });
    } else {
      torsoParts.push({ geo: new THREE.TorusGeometry(0.072, 0.014, 6, 14), col: cfg.skin, x: 0, y: 0.485, z: -0.002, rx: Math.PI * 0.5 });
    }
    if (cfg.jhola) {
      torsoParts.push({
        geo: new THREE.TorusGeometry(0.228, 0.014, 6, 20),
        col: cfg.bag,
        x: 0.0,
        y: 0.22,
        z: 0.0,
        rz: -0.62,
        sx: 0.96,
        sy: 1.16,
        sz: 0.62,
      });
    }
    addPart(torsoGroup, regMerged(torsoParts), toonMat);

    // Separate swaying Jhola cloth pouch
    if (cfg.jhola) {
      jholaPivot.position.set(-0.205, 0.07, 0.015);
      torsoGroup.add(jholaPivot);
      addPart(
        jholaPivot,
        regMerged([
          { geo: new THREE.SphereGeometry(0.118, 12, 8), col: cfg.bag, x: 0, y: -0.09, z: 0, sx: 0.42, sy: 1.05, sz: 0.96 },
          { geo: new THREE.CapsuleGeometry(0.036, 0.11, 5, 8), col: '#694122', x: -0.012, y: -0.01, z: 0, rx: Math.PI * 0.5, sx: 0.72, sy: 1.0, sz: 0.55 },
        ]),
        toonMat
      );
    }

    // Sculpted Head + ears + layered hair + glasses
    headGroup.position.set(0, 0.505, 0);
    torsoGroup.add(headGroup);
    const headParts = [
      { geo: new THREE.CylinderGeometry(0.048, 0.060, 0.10, 12), col: cfg.skin, x: 0, y: 0.03, z: 0 },
      { geo: new THREE.SphereGeometry(0.120, 16, 12), col: cfg.skin, x: 0, y: 0.172, z: -0.004, sx: 0.92, sy: 1.08, sz: 0.98 },
      { geo: new THREE.SphereGeometry(0.024, 8, 6), col: cfg.skin, x: -0.108, y: 0.168, z: 0.006, sx: 0.45, sy: 0.95, sz: 0.7 },
      { geo: new THREE.SphereGeometry(0.024, 8, 6), col: cfg.skin, x: 0.108, y: 0.168, z: 0.006, sx: 0.45, sy: 0.95, sz: 0.7 },
      // Layered organic hair cap + sculpted front locks + nape volume
      { geo: new THREE.SphereGeometry(0.125, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.63), col: cfg.hair, x: 0, y: 0.184, z: 0.008, sx: 0.94, sy: 1.06, sz: 1.02 },
      { geo: new THREE.CapsuleGeometry(0.036, 0.068, 6, 10), col: cfg.hair, x: -0.036, y: 0.232, z: -0.056, rx: 0.28, ry: 0.30, rz: 1.25, sy: 0.82 },
      { geo: new THREE.CapsuleGeometry(0.034, 0.058, 6, 10), col: cfg.hair, x: 0.040, y: 0.228, z: -0.056, rx: 0.28, ry: -0.25, rz: -1.20, sy: 0.82 },
      { geo: new THREE.SphereGeometry(0.088, 12, 8), col: cfg.hair, x: 0, y: 0.145, z: 0.068, sx: 1.04, sy: 0.95, sz: 0.78 },
      // Eyes
      { geo: new THREE.SphereGeometry(0.014, 8, 6), col: '#1a1615', x: -0.040, y: 0.175, z: -0.114 },
      { geo: new THREE.SphereGeometry(0.014, 8, 6), col: '#1a1615', x: 0.040, y: 0.175, z: -0.114 },
    ];
    if (cfg.glasses) {
      headParts.push(
        { geo: new THREE.TorusGeometry(0.025, 0.004, 6, 14), col: '#2c2927', x: -0.042, y: 0.175, z: -0.123 },
        { geo: new THREE.TorusGeometry(0.025, 0.004, 6, 14), col: '#2c2927', x: 0.042, y: 0.175, z: -0.123 },
        { geo: new THREE.CylinderGeometry(0.003, 0.003, 0.032, 6), col: '#2c2927', x: 0, y: 0.179, z: -0.123, rz: Math.PI * 0.5 }
      );
    }
    addPart(headGroup, regMerged(headParts), toonMat);

    // Sculpted Legs with thigh -> knee -> shin -> ankle/shoe articulation
    const buildLeg = (hipPivot, kneePivot, footPivot, sideX) => {
      hipPivot.position.set(sideX, -0.02, 0);
      hipsGroup.add(hipPivot);

      addPart(
        hipPivot,
        regMerged([
          { geo: new THREE.SphereGeometry(0.068, 12, 8), col: cfg.bottom, x: 0, y: 0, z: 0 },
          { geo: new THREE.CylinderGeometry(0.068, 0.055, 0.38, 12), col: cfg.bottom, x: 0, y: -0.19, z: 0 },
        ]),
        toonMat
      );

      kneePivot.position.set(0, -0.38, 0);
      hipPivot.add(kneePivot);
      addPart(
        kneePivot,
        regMerged([
          { geo: new THREE.SphereGeometry(0.055, 12, 8), col: cfg.bottom, x: 0, y: 0, z: 0 },
          { geo: new THREE.CylinderGeometry(0.054, 0.041, 0.38, 12), col: cfg.bottom, x: 0, y: -0.19, z: 0 },
        ]),
        toonMat
      );

      footPivot.position.set(0, -0.38, 0);
      kneePivot.add(footPivot);
      addPart(
        footPivot,
        regMerged([
          { geo: new THREE.SphereGeometry(0.040, 10, 7), col: cfg.bottom, x: 0, y: 0.0, z: 0 },
          { geo: new THREE.CapsuleGeometry(0.042, 0.095, 6, 10), col: cfg.shoes, x: 0, y: -0.036, z: -0.045, rx: Math.PI * 0.5, sx: 1.06, sy: 0.84, sz: 1.0 },
          { geo: new THREE.CapsuleGeometry(0.044, 0.100, 6, 10), col: '#34363a', x: 0, y: -0.055, z: -0.045, rx: Math.PI * 0.5, sx: 1.08, sy: 0.42, sz: 1.0 },
        ]),
        toonMat
      );
    };
    buildLeg(leftLegPivot, leftKneePivot, leftFootPivot, -0.088);
    buildLeg(rightLegPivot, rightKneePivot, rightFootPivot, 0.088);

    // Sculpted Arms with deltoid cap -> upper arm -> elbow -> forearm -> hand
    const buildArm = (shoulderPivot, elbowPivot, sideX, withCig) => {
      shoulderPivot.position.set(sideX, 0.398, 0);
      torsoGroup.add(shoulderPivot);

      addPart(
        shoulderPivot,
        regMerged([
          { geo: new THREE.SphereGeometry(0.048, 12, 8), col: cfg.top, x: 0, y: 0, z: 0, sx: 0.90, sy: 0.88, sz: 0.92 },
          { geo: new THREE.CylinderGeometry(0.046, 0.039, 0.25, 12), col: cfg.top, x: 0, y: -0.125, z: 0 },
        ]),
        toonMat
      );

      elbowPivot.position.set(0, -0.25, 0);
      shoulderPivot.add(elbowPivot);
      const sleeveCol = cfg.style === 'kurta' ? cfg.top : cfg.skin;
      addPart(
        elbowPivot,
        regMerged([
          { geo: new THREE.SphereGeometry(0.039, 10, 8), col: sleeveCol, x: 0, y: 0, z: 0 },
          { geo: new THREE.CylinderGeometry(0.038, 0.030, 0.22, 12), col: sleeveCol, x: 0, y: -0.11, z: 0 },
          { geo: new THREE.CapsuleGeometry(0.029, 0.036, 6, 8), col: cfg.skin, x: 0, y: -0.245, z: -0.008, sx: 0.78, sy: 1.0, sz: 1.15 },
        ]),
        toonMat
      );

      if (withCig) {
        cigGroup.position.set(0, -0.255, -0.025);
        elbowPivot.add(cigGroup);
        addPart(
          cigGroup,
          regMerged([
            { geo: new THREE.CylinderGeometry(0.008, 0.008, 0.068, 6), col: '#f4f0e4', x: 0, y: 0, z: -0.034, rx: Math.PI * 0.5 },
          ]),
          toonMat
        );
        const ember = addPart(
          cigGroup,
          regMerged([
            { geo: new THREE.SphereGeometry(0.011, 6, 5), col: '#ff5f1f', em: 1.4, x: 0, y: 0, z: -0.069 },
          ]),
          toonMat
        );
        ember.castShadow = false;

        const puffGeo = new THREE.SphereGeometry(0.028, 6, 5);
        disposableGeos.push(puffGeo);
        for (let i = 0; i < 4; i++) {
          const puff = new THREE.Mesh(puffGeo, smokeMat);
          puff.position.set(0, 0.04 + i * 0.08, -0.07);
          cigGroup.add(puff);
          smokePuffs.push(puff);
        }
        cigGroup.visible = false;
      } else {
        // Left hand held Cha / Singara / Roll prop group
        heldGroup.position.set(0, -0.235, -0.032);
        elbowPivot.add(heldGroup);
        heldGroup.add(chaPropGroup, singaraPropGroup, rollPropGroup);

        // 1. Matir Bhar tea cup + tea surface + steam wisps
        addPart(
          chaPropGroup,
          regMerged([
            { geo: new THREE.CylinderGeometry(0.040, 0.026, 0.082, 10), col: '#bd6538', x: 0, y: 0.025, z: -0.018 },
            { geo: new THREE.CylinderGeometry(0.035, 0.035, 0.010, 10), col: '#c97e2f', x: 0, y: 0.064, z: -0.018 },
          ]),
          toonMat
        );
        const steamGeo = new THREE.SphereGeometry(0.022, 6, 5);
        disposableGeos.push(steamGeo);
        for (let i = 0; i < 3; i++) {
          const sp = new THREE.Mesh(steamGeo, smokeMat);
          sp.position.set(0, 0.09 + i * 0.06, -0.018);
          chaPropGroup.add(sp);
          teaSteamPuffs.push(sp);
        }

        // 2. Newspaper packet with two crisp golden singaras
        addPart(
          singaraPropGroup,
          regMerged([
            { geo: new THREE.BoxGeometry(0.088, 0.056, 0.072), col: '#ebe5d6', x: 0, y: 0.018, z: -0.024, rx: 0.12 },
            { geo: new THREE.ConeGeometry(0.024, 0.044, 4), col: '#d99536', x: -0.018, y: 0.056, z: -0.024, rx: 0.2, ry: 0.3 },
            { geo: new THREE.ConeGeometry(0.024, 0.044, 4), col: '#cf892c', x: 0.018, y: 0.054, z: -0.020, rx: -0.15, ry: 0.7 },
          ]),
          toonMat
        );

        // 3. Paper-wrapped Egg Roll
        addPart(
          rollPropGroup,
          regMerged([
            { geo: new THREE.CylinderGeometry(0.024, 0.022, 0.145, 9), col: '#d69848', x: 0, y: 0.042, z: -0.022, rx: -0.25 },
            { geo: new THREE.CylinderGeometry(0.027, 0.024, 0.088, 9), col: '#f2ece0', x: 0, y: 0.016, z: -0.016, rx: -0.25 },
          ]),
          toonMat
        );

        chaPropGroup.visible = heldItem === 'cha';
        singaraPropGroup.visible = heldItem === 'singara';
        rollPropGroup.visible = heldItem === 'roll';
        heldGroup.visible = !!heldItem;
      }
    };
    buildArm(leftArmPivot, leftElbowPivot, -0.194, false);
    buildArm(rightArmPivot, rightElbowPivot, 0.194, true);
  }

  buildBody(currentCfg);

  // Target joint state damped every frame for silky transitions across modes & speeds
  const pose = {
    hipX: 0,
    hipY: 0.855,
    hipZ: 0,
    hipRX: 0,
    hipRY: 0,
    hipRZ: 0,
    torsoRX: -0.02,
    torsoRY: 0,
    torsoRZ: 0,
    headRX: 0,
    headRY: 0,
    lLegRX: 0,
    lLegRY: 0,
    lLegRZ: 0,
    rLegRX: 0,
    rLegRY: 0,
    rLegRZ: 0,
    lKneeRX: 0,
    rKneeRX: 0,
    lFootRX: 0,
    rFootRX: 0,
    lArmRX: 0,
    lArmRY: 0,
    lArmRZ: 0.07,
    rArmRX: 0,
    rArmRY: 0,
    rArmRZ: -0.07,
    lElbowRX: 0.14,
    rElbowRX: 0.14,
    jholaRX: 0,
    jholaRZ: 0,
  };

  function updatePose(mode, phase, dt, opts = {}) {
    const lean = opts.turnLean || 0;
    const turnYaw = opts.turnYaw || 0;
    const puffPhase = opts.puffPhase || 0;
    const walkSpeed = opts.walkSpeed || 4.6;
    const sprintSpeed = opts.sprintSpeed || 9.8;
    const speed = opts.speed != null ? opts.speed : mode === 'sprint' ? sprintSpeed : mode === 'walk' ? walkSpeed : 0;

    cigGroup.visible = mode === 'adda';
    if (dt > 0) {
      if (sipTimer > 0) sipTimer = Math.max(0, sipTimer - dt);
      steamPhase += dt;
    }
    const showHeld = !!heldItem && mode !== 'bike';
    heldGroup.visible = showHeld;
    if (showHeld && heldItem === 'cha') {
      for (let i = 0; i < teaSteamPuffs.length; i++) {
        const t = (steamPhase * 0.72 + i * 0.33) % 1;
        const sp = teaSteamPuffs[i];
        sp.position.set(Math.sin(steamPhase * 1.8 + i) * 0.018 * t, 0.08 + t * 0.22, -0.018);
        sp.scale.setScalar(0.45 + t * 1.15);
      }
    }

    // Target defaults (standing neutral)
    let tHipX = 0;
    let tHipY = 0.855;
    let tHipZ = 0;
    let tHipRX = 0;
    let tHipRY = 0;
    let tHipRZ = 0;
    let tTorsoRX = -0.02;
    let tTorsoRY = 0;
    let tTorsoRZ = 0;
    let tHeadRX = 0;
    let tHeadRY = Math.max(-0.35, Math.min(0.35, turnYaw));
    let tLLegRX = 0;
    let tLLegRY = 0;
    let tLLegRZ = 0;
    let tRLegRX = 0;
    let tRLegRY = 0;
    let tRLegRZ = 0;
    let tLKneeRX = -0.03;
    let tRKneeRX = -0.03;
    let tLFootRX = 0.02;
    let tRFootRX = 0.02;
    let tLArmRX = 0;
    let tLArmRY = 0;
    let tLArmRZ = 0.07;
    let tRArmRX = 0;
    let tRArmRY = 0;
    let tRArmRZ = -0.07;
    let tLElbowRX = 0.14;
    let tRElbowRX = 0.14;
    let tJholaRX = 0;
    let tJholaRZ = 0;

    if (mode === 'bike') {
      tHipY = 0.89;
      tHipZ = 0.25;
      tHipRZ = lean;
      tTorsoRX = -0.34;
      tHeadRX = 0.24;

      const sL = Math.sin(phase);
      const cL = Math.cos(phase);
      const sR = Math.sin(phase + Math.PI);
      const cR = Math.cos(phase + Math.PI);
      tLLegRX = 0.68 + sL * 0.36;
      tLKneeRX = -0.86 - cL * 0.32;
      tLFootRX = -0.10 + cL * 0.15;
      tRLegRX = 0.68 + sR * 0.36;
      tRKneeRX = -0.86 - cR * 0.32;
      tRFootRX = -0.10 + cR * 0.15;

      // Forward-bent elbows (+rotation.x) reaching onto handlebars
      tLArmRX = 0.82;
      tLArmRY = 0.12;
      tLArmRZ = 0.10;
      tRArmRX = 0.82;
      tRArmRY = -0.12;
      tRArmRZ = -0.10;
      tLElbowRX = 0.34;
      tRElbowRX = 0.34;
      tJholaRZ = 0.10 + Math.sin(phase) * 0.03;
    } else if (mode === 'adda') {
      tHipY = 0.25;
      tTorsoRX = -0.06 + Math.sin(phase * 0.7) * 0.03;
      tLLegRX = 1.28;
      tLLegRY = 0.38;
      tLLegRZ = -0.12;
      tRLegRX = 1.28;
      tRLegRY = -0.38;
      tRLegRZ = 0.12;
      tLKneeRX = -1.78;
      tRKneeRX = -1.78;
      tLFootRX = -0.25;
      tRFootRX = -0.25;

      tLArmRX = 0.28;
      tLArmRY = 0.16;
      tLArmRZ = 0.18;
      tLElbowRX = 0.56;

      // Drag / gesture with cigarette hand (elbows strictly >= 0)
      const drag = Math.max(0, Math.sin(puffPhase * 0.75)) ** 2;
      tRArmRX = 0.44 + drag * 0.68;
      tRArmRY = -0.18 - drag * 0.18;
      tRArmRZ = -0.16;
      tRElbowRX = 0.72 + drag * 0.74;
      tHeadRX = Math.sin(phase * 0.9) * 0.06 - drag * 0.08;
      tHeadRY = Math.sin(phase * 0.45) * 0.16;

      for (let i = 0; i < smokePuffs.length; i++) {
        const t = (puffPhase * 0.55 + i * 0.25) % 1;
        const puff = smokePuffs[i];
        puff.position.set(
          Math.sin(puffPhase * 1.4 + i) * 0.04 * t,
          0.03 + t * 0.44,
          -0.07 - t * 0.06
        );
        puff.scale.setScalar(0.45 + t * 1.35);
      }
    } else {
      // Smooth continuous blend: Idle <-> Walk <-> Sprint
      const locoBlend = Math.max(0, Math.min(1, speed / walkSpeed));
      const runBlend = Math.max(0, Math.min(1, (speed - walkSpeed) / Math.max(0.1, sprintSpeed - walkSpeed)));
      const idleWeight = 1 - locoBlend;

      const breath = Math.sin(phase * 1.35);
      const pL = phase;
      const pR = phase + Math.PI;
      const sL = Math.sin(pL);
      const sR = Math.sin(pR);

      // Smooth cosine double-frequency vertical bob + gentle lateral weight shift
      const bobAmp = 0.022 * locoBlend + 0.026 * runBlend;
      tHipY = 0.855 + breath * 0.005 * idleWeight - bobAmp * (0.5 + 0.5 * Math.cos(2 * phase));
      tHipX = Math.cos(phase) * 0.022 * locoBlend * (1 - 0.35 * runBlend);
      tHipRY = -sL * (0.10 * locoBlend + 0.04 * runBlend);
      tHipRZ = -Math.cos(phase) * 0.045 * locoBlend + lean * 0.42;

      // Contrapposto upper-body twist & forward momentum lean
      tTorsoRX = -0.02 * idleWeight - (0.065 * locoBlend + 0.16 * runBlend);
      tTorsoRY = sL * (0.16 * locoBlend + 0.09 * runBlend);
      tTorsoRZ = Math.cos(phase) * 0.03 * locoBlend + lean * 0.58;

      tHeadRX = 0.02 * runBlend + Math.cos(2 * phase) * 0.015 * locoBlend;
      tHeadRY = -sL * 0.07 * locoBlend + Math.max(-0.35, Math.min(0.35, turnYaw));

      // Hip swing: positive X = leg forward (-Z), negative X = leg back (+Z)
      const hipAmp = 0.54 * locoBlend + 0.38 * runBlend;
      tLLegRX = sL * hipAmp + 0.06 * runBlend;
      tRLegRX = sR * hipAmp + 0.06 * runBlend;

      // Asymmetric knee flexion (always <= 0): peak clearance during swing, gentle cushion on stance
      const kneeCurve = (p) => {
        const swing = Math.pow(Math.max(0, Math.cos(p + 0.35)), 1.35);
        const stance = Math.pow(Math.max(0, Math.sin(p - 0.35)), 2.0);
        const swingAmt = 0.64 * locoBlend + 0.46 * runBlend;
        const stanceAmt = 0.14 * locoBlend + 0.10 * runBlend;
        return -(swing * swingAmt + stance * stanceAmt + 0.04 * locoBlend + 0.12 * runBlend);
      };
      tLKneeRX = kneeCurve(pL);
      tRKneeRX = kneeCurve(pR);

      // Ankle articulation: heel strike up (+), toe push-off down (-)
      const footCurve = (p) => (Math.sin(p) * 0.22 - Math.max(0, -Math.sin(p)) * 0.14) * locoBlend;
      tLFootRX = footCurve(pL);
      tRFootRX = footCurve(pR);

      // Phase-lagged relaxed arm swing + forward-bending elbows (>= 0)
      const pArm = phase - 0.28;
      const sArmL = Math.sin(pArm);
      const armAmp = 0.40 * locoBlend + 0.44 * runBlend;
      const idleArmSway = Math.sin(phase * 0.85) * 0.035 * idleWeight;
      tLArmRX = -sArmL * armAmp + idleArmSway;
      tRArmRX = sArmL * armAmp - idleArmSway;
      tLArmRZ = 0.065 + 0.025 * locoBlend;
      tRArmRZ = -0.065 - 0.025 * locoBlend;

      tLElbowRX = 0.14 + (0.20 + Math.max(0, -sArmL) * 0.24) * locoBlend + 0.68 * runBlend;
      tRElbowRX = 0.14 + (0.20 + Math.max(0, sArmL) * 0.24) * locoBlend + 0.68 * runBlend;

      // Jhola bag trails behind torso motion subtly
      tJholaRX = (0.04 + 0.07 * Math.cos(phase)) * locoBlend + 0.08 * runBlend;
      tJholaRZ = Math.sin(phase) * 0.05 * locoBlend + 0.04 * idleWeight * Math.sin(phase * 0.85) + lean * 0.4;
    }

    if (showHeld) {
      const sipRaise = sipTimer > 0 ? Math.sin((sipTimer / 0.85) * Math.PI) : 0;
      tLArmRX = 0.28 + sipRaise * 0.44;
      tLArmRY = 0.34;
      tLArmRZ = -0.24;
      tLElbowRX = 0.96 + sipRaise * 0.56;
    }

    const rate = mode === 'adda' ? 12 : 16;
    pose.hipX = damp(pose.hipX, tHipX, rate, dt);
    pose.hipY = damp(pose.hipY, tHipY, rate, dt);
    pose.hipZ = damp(pose.hipZ, tHipZ, rate, dt);
    pose.hipRX = damp(pose.hipRX, tHipRX, rate, dt);
    pose.hipRY = damp(pose.hipRY, tHipRY, rate, dt);
    pose.hipRZ = damp(pose.hipRZ, tHipRZ, rate, dt);
    pose.torsoRX = damp(pose.torsoRX, tTorsoRX, rate, dt);
    pose.torsoRY = damp(pose.torsoRY, tTorsoRY, rate, dt);
    pose.torsoRZ = damp(pose.torsoRZ, tTorsoRZ, rate, dt);
    pose.headRX = damp(pose.headRX, tHeadRX, rate, dt);
    pose.headRY = damp(pose.headRY, tHeadRY, rate, dt);

    pose.lLegRX = damp(pose.lLegRX, tLLegRX, 18, dt);
    pose.lLegRY = damp(pose.lLegRY, tLLegRY, 16, dt);
    pose.lLegRZ = damp(pose.lLegRZ, tLLegRZ, 16, dt);
    pose.rLegRX = damp(pose.rLegRX, tRLegRX, 18, dt);
    pose.rLegRY = damp(pose.rLegRY, tRLegRY, 16, dt);
    pose.rLegRZ = damp(pose.rLegRZ, tRLegRZ, 16, dt);

    pose.lKneeRX = damp(pose.lKneeRX, tLKneeRX, 20, dt);
    pose.rKneeRX = damp(pose.rKneeRX, tRKneeRX, 20, dt);
    pose.lFootRX = damp(pose.lFootRX, tLFootRX, 18, dt);
    pose.rFootRX = damp(pose.rFootRX, tRFootRX, 18, dt);

    pose.lArmRX = damp(pose.lArmRX, tLArmRX, 16, dt);
    pose.lArmRY = damp(pose.lArmRY, tLArmRY, 16, dt);
    pose.lArmRZ = damp(pose.lArmRZ, tLArmRZ, 16, dt);
    pose.rArmRX = damp(pose.rArmRX, tRArmRX, 16, dt);
    pose.rArmRY = damp(pose.rArmRY, tRArmRY, 16, dt);
    pose.rArmRZ = damp(pose.rArmRZ, tRArmRZ, 16, dt);
    pose.lElbowRX = damp(pose.lElbowRX, tLElbowRX, 18, dt);
    pose.rElbowRX = damp(pose.rElbowRX, tRElbowRX, 18, dt);
    pose.jholaRX = damp(pose.jholaRX, tJholaRX, 10, dt);
    pose.jholaRZ = damp(pose.jholaRZ, tJholaRZ, 10, dt);

    hipsGroup.position.set(pose.hipX, pose.hipY, pose.hipZ);
    hipsGroup.rotation.set(pose.hipRX, pose.hipRY, pose.hipRZ);
    torsoGroup.rotation.set(pose.torsoRX, pose.torsoRY, pose.torsoRZ);
    headGroup.rotation.set(pose.headRX, pose.headRY, 0);

    leftLegPivot.rotation.set(pose.lLegRX, pose.lLegRY, pose.lLegRZ);
    rightLegPivot.rotation.set(pose.rLegRX, pose.rLegRY, pose.rLegRZ);
    leftKneePivot.rotation.set(pose.lKneeRX, 0, 0);
    rightKneePivot.rotation.set(pose.rKneeRX, 0, 0);
    leftFootPivot.rotation.set(pose.lFootRX, 0, 0);
    rightFootPivot.rotation.set(pose.rFootRX, 0, 0);

    leftArmPivot.rotation.set(pose.lArmRX, pose.lArmRY, pose.lArmRZ);
    rightArmPivot.rotation.set(pose.rArmRX, pose.rArmRY, pose.rArmRZ);
    leftElbowPivot.rotation.set(pose.lElbowRX, 0, 0);
    rightElbowPivot.rotation.set(pose.rElbowRX, 0, 0);
    jholaPivot.rotation.set(pose.jholaRX, 0, pose.jholaRZ);
  }

  function setHeldItem(kind) {
    heldItem = kind || null;
    chaPropGroup.visible = heldItem === 'cha';
    singaraPropGroup.visible = heldItem === 'singara';
    rollPropGroup.visible = heldItem === 'roll';
    heldGroup.visible = !!heldItem;
    return heldItem;
  }

  function triggerSip() {
    if (!heldItem) return false;
    sipTimer = 0.85;
    return true;
  }

  return {
    root,
    toonMat,
    updatePose,
    rebuildAvatar: buildBody,
    setHeldItem,
    getHeldItem: () => heldItem,
    triggerSip,
    getConfig: () => ({ ...currentCfg }),
  };
}
