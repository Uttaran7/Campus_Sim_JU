import * as THREE from 'three';
import { createSimpleToonMaterial } from '../shaders/simpleToon.glsl.js';
import { createLocalBuilder, createBilingualSign } from './landmarkUtils.js';

const _m4 = new THREE.Matrix4();
const _nm3 = new THREE.Matrix3();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _col = new THREE.Color();
const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3(1, 1, 1);
const _quat = new THREE.Quaternion();
const _eul = new THREE.Euler(0, 0, 0, 'YXZ');

function mergeColoredParts(parts) {
  const pos = [];
  const norm = [];
  const col = [];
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
    _col.set(part.col || '#ffffff');

    for (let i = 0; i < vCount; i++) {
      _v.set(pArr[i * 3], pArr[i * 3 + 1], pArr[i * 3 + 2]).applyMatrix4(_m4);
      pos.push(_v.x, _v.y, _v.z);
      _n.set(nArr[i * 3], nArr[i * 3 + 1], nArr[i * 3 + 2]).applyMatrix3(_nm3).normalize();
      norm.push(_n.x, _n.y, _n.z);
      col.push(_col.r, _col.g, _col.b);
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
  out.setIndex(idx);
  out.computeBoundingSphere();
  return out;
}

function buildBandMember({ wx, wy, wz, yaw, shirt, pants, skin, hair, instrument, mat }) {
  const root = new THREE.Group();
  root.position.set(wx, wy, wz);
  root.rotation.y = yaw;

  const isSeated = instrument === 'cajon';
  const staticParts = [];
  if (isSeated) {
    for (const sx of [-0.09, 0.09]) {
      staticParts.push(
        { geo: new THREE.CylinderGeometry(0.055, 0.048, 0.34, 7), col: pants, x: sx, y: 0.42, z: -0.14, rx: Math.PI * 0.45 },
        { geo: new THREE.CylinderGeometry(0.045, 0.038, 0.36, 7), col: pants, x: sx, y: 0.20, z: -0.32 }
      );
    }
  } else {
    for (const sx of [-0.09, 0.09]) {
      staticParts.push(
        { geo: new THREE.CylinderGeometry(0.06, 0.042, 0.78, 8), col: pants, x: sx, y: 0.39, z: 0 },
        { geo: new THREE.BoxGeometry(0.09, 0.07, 0.19), col: '#e6e0d2', x: sx, y: 0.035, z: -0.03 }
      );
    }
  }
  const legsMesh = new THREE.Mesh(mergeColoredParts(staticParts), mat);
  legsMesh.castShadow = true;
  root.add(legsMesh);

  const upperPivot = new THREE.Group();
  upperPivot.position.set(0, isSeated ? 0.46 : 0.78, 0);
  root.add(upperPivot);

  const torsoParts = [
    { geo: new THREE.BoxGeometry(0.33, 0.44, 0.20), col: shirt, y: 0.22 },
    { geo: new THREE.SphereGeometry(0.115, 10, 8), col: skin, y: 0.56, z: -0.01 },
    { geo: new THREE.SphereGeometry(0.120, 10, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), col: hair, y: 0.575, z: 0.01 },
  ];
  if (instrument === 'guitar' || instrument === 'bass') {
    const bodyCol = instrument === 'guitar' ? '#bd6d2f' : '#294c70';
    torsoParts.push(
      { geo: new THREE.BoxGeometry(0.36, 0.46, 0.09), col: bodyCol, x: 0.04, y: 0.18, z: -0.16, rz: -0.35 },
      { geo: new THREE.BoxGeometry(0.06, 0.56, 0.05), col: '#3b2416', x: -0.22, y: 0.44, z: -0.16, rz: -0.45 }
    );
  }
  const upperMesh = new THREE.Mesh(mergeColoredParts(torsoParts), mat);
  upperMesh.castShadow = true;
  upperPivot.add(upperMesh);

  const lArmPivot = new THREE.Group();
  lArmPivot.position.set(-0.20, 0.38, 0);
  upperPivot.add(lArmPivot);
  const rArmPivot = new THREE.Group();
  rArmPivot.position.set(0.20, 0.38, 0);
  upperPivot.add(rArmPivot);

  const makeArmMesh = () =>
    new THREE.Mesh(
      mergeColoredParts([
        { geo: new THREE.CylinderGeometry(0.042, 0.034, 0.38, 7), col: shirt, y: -0.16 },
        { geo: new THREE.SphereGeometry(0.033, 6, 5), col: skin, y: -0.36 },
      ]),
      mat
    );
  const lArmMesh = makeArmMesh();
  const rArmMesh = makeArmMesh();
  lArmPivot.add(lArmMesh);
  rArmPivot.add(rArmMesh);

  return { root, upperPivot, lArmPivot, rArmPivot, instrument };
}

/**
 * Open Air Theatre (oat) at (-104.8, -479.0):
 * 8-tier semicircular stepped concrete seating amphitheatre with radial stairs,
 * terracotta rim parapet, raised stage with 4-piece student band, ~56 vibing audience NPCs,
 * dusk/night concert phone flashlights, spotlights, and bilingual sign.
 */
export function buildOatAmphitheatre(landmark, terrain, sharedUniforms, toonMat = null) {
  const mat = toonMat || createSimpleToonMaterial(sharedUniforms, { useEmissive: true });
  const cx = landmark.x;
  const cz = landmark.z;
  const baseY = terrain.sampleHeight(cx, cz) - 0.05;
  // Face stage on South-West (-Z/+Z aligned nicely toward north auditorium steps)
  const angleRad = 0.36;
  const b = createLocalBuilder(cx, cz, angleRad, baseY);

  // Circular courtyard plaza floor at center
  b.cyl(0, 0.08, 0, 9.2, 9.5, 0.18, 24, '#cfc5b2');

  // 8 concentric stepped concrete seating tiers wrapping the north/west/east arc (angles -100°..+100°)
  const tiers = 8;
  const arcSegs = 18;
  const spanRad = (Math.PI * 196) / 180;
  for (let t = 0; t < tiers; t++) {
    const rIn = 8.8 + t * 1.45;
    const rOut = rIn + 1.50;
    const rMid = (rIn + rOut) * 0.5;
    const hStep = 0.42 + t * 0.42;
    const segLen = (rMid * spanRad) / arcSegs + 0.16;

    for (let s = 0; s < arcSegs; s++) {
      const a = -spanRad * 0.5 + ((s + 0.5) / arcSegs) * spanRad;
      const u = Math.sin(a) * rMid;
      const v = -Math.cos(a) * rMid;
      const col = t % 2 === 0 ? '#dbd2c1' : '#d2c7b4';
      b.box(u, hStep * 0.5, v, segLen, hStep, 1.54, col, -a);
      // Warm maroon edge riser highlight on outer bench row
      if (t === tiers - 1) {
        b.box(Math.sin(a) * (rOut + 0.25), hStep + 0.45, -Math.cos(a) * (rOut + 0.25), segLen + 0.08, 0.90, 0.48, '#873529', -a);
        b.box(Math.sin(a) * (rOut + 0.25), hStep + 0.92, -Math.cos(a) * (rOut + 0.25), segLen + 0.12, 0.14, 0.56, '#f1e5ce', -a);
      }
    }
  }

  // 3 radial aisle stairways leading down into the bowl
  for (const a of [-0.92, 0.0, 0.92]) {
    for (let step = 0; step < 14; step++) {
      const r = 8.9 + step * 0.84;
      const h = 0.24 + step * 0.24;
      b.box(Math.sin(a) * r, h * 0.5, -Math.cos(a) * r, 1.4, h, 0.88, '#b5aa97', -a);
    }
  }

  // Raised performance stage on South (+v = +10.2) facing north toward the audience (-v)
  const sv = 10.2;
  b.box(0, 0.55, sv, 14.8, 1.10, 7.8, '#873529');
  b.box(0, 1.12, sv, 15.2, 0.14, 8.1, '#d8ceba');
  // Stage access steps on left & right wings
  for (const sx of [-8.2, 8.2]) {
    b.box(sx, 0.45, sv - 1.5, 1.6, 0.9, 3.6, '#ccc1ad');
  }
  // Acoustic backdrop wall & stage truss pillars
  b.box(0, 3.6, sv + 3.4, 14.0, 5.0, 0.55, '#ede1cc');
  b.box(0, 5.9, sv + 3.4, 14.4, 0.42, 0.72, '#873529');
  for (const px of [-6.6, 6.6]) {
    b.cyl(px, 3.8, sv - 3.0, 0.24, 0.26, 5.4, 10, '#f3ebd8');
    b.cyl(px, 3.8, sv + 3.0, 0.24, 0.26, 5.4, 10, '#f3ebd8');
  }

  // Sloped acoustic stage canopy roof + lighting rig bar + glowing stage spotlights
  b.box(0, 6.65, sv - 0.2, 15.6, 0.36, 8.6, '#7f3025', 0, -0.09);
  b.box(0, 6.86, sv - 0.2, 15.9, 0.16, 8.9, '#f3e9d5', 0, -0.09);
  b.box(0, 6.18, sv - 3.2, 13.0, 0.16, 0.22, '#2a2e33');
  for (let lx = -5.0; lx <= 5.0; lx += 2.0) {
    b.box(lx, 5.98, sv - 3.2, 0.24, 0.24, 0.30, '#ffe399', 0, 0.35, 0, 1.25);
  }
  // Stage monitor wedges, cajon box, amp stack & center microphone stand
  b.box(0, 1.26, sv - 2.6, 0.56, 0.24, 0.38, '#262a2e', 0, -0.35);
  b.box(-2.4, 1.26, sv - 2.4, 0.56, 0.24, 0.38, '#262a2e', -0.2, -0.35);
  b.box(2.4, 1.26, sv - 2.4, 0.56, 0.24, 0.38, '#262a2e', 0.2, -0.35);
  b.box(4.4, 1.56, sv + 1.4, 0.95, 0.74, 0.52, '#22252a', 0.35); // guitar amp
  b.box(-1.2, 1.43, sv + 0.95, 0.36, 0.48, 0.36, '#8c5a32', -0.1); // wooden cajon box

  b.cyl(0, 1.22, sv - 1.75, 0.20, 0.24, 0.06, 8, '#282c30');
  b.cyl(0, 1.88, sv - 1.75, 0.02, 0.02, 1.32, 6, '#363b40');
  b.box(0, 2.56, sv - 1.69, 0.08, 0.06, 0.14, '#1d2024', 0, -0.2);

  // Solid backing plaque behind stage canopy signboard so back isn't mirrored
  b.box(0, 7.52, sv - 4.32, 6.4, 1.30, 0.16, '#7f3025');

  const group = new THREE.Group();
  group.name = 'Landmark_OAT';

  const mesh = new THREE.Mesh(b.finalizeGeometry(), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'OatAmphitheatreMesh';
  group.add(mesh);

  // 4-Piece Student Band on stage (facing audience -v -> world yaw = localYaw - angleRad)
  const stageY = baseY + 1.19;
  const bandDefs = [
    { u: 0.0, v: sv - 1.15, lyaw: 0.0, shirt: '#a82c24', pants: '#232830', skin: '#c48a5b', hair: '#191412', instrument: 'vocal' },
    { u: -2.8, v: sv - 0.75, lyaw: -0.22, shirt: '#c98e2b', pants: '#262d38', skin: '#ae7249', hair: '#1c1715', instrument: 'guitar' },
    { u: 2.8, v: sv - 0.75, lyaw: 0.22, shirt: '#336c6e', pants: '#212529', skin: '#cf976b', hair: '#1e1814', instrument: 'bass' },
    { u: -1.2, v: sv + 0.90, lyaw: -0.10, shirt: '#ebe2cf', pants: '#34302c', skin: '#b67b50', hair: '#181412', instrument: 'cajon' },
  ];
  const bandMembers = bandDefs.map((bd) => {
    const [wx, wz] = b.localToWorld(bd.u, bd.v);
    const m = buildBandMember({
      wx,
      wy: stageY,
      wz,
      yaw: bd.lyaw - angleRad,
      shirt: bd.shirt,
      pants: bd.pants,
      skin: bd.skin,
      hair: bd.hair,
      instrument: bd.instrument,
      mat,
    });
    group.add(m.root);
    return m;
  });

  // ~56 Vibing Audience NPCs seated along OAT tiers 0..6 (3 InstancedMesh + phone flashlights)
  const AISLES = [-0.92, 0.0, 0.92];
  const AUD_SHIRTS = ['#b3432b', '#ebe3d2', '#28587b', '#41694a', '#c98e2b', '#5d3962', '#8e3854', '#336c6e'];
  const AUD_SKINS = ['#d8a175', '#be8356', '#a4693f', '#8d552f'];
  const audience = [];
  for (let t = 0; t < 7; t++) {
    const rMid = 8.8 + t * 1.45 + 0.75;
    const seatY = 0.42 + t * 0.42;
    const countOnTier = 11 + (t % 3);
    for (let k = 0; k < countOnTier; k++) {
      const a = -spanRad * 0.46 + ((k + 0.35 + ((t * 0.29) % 0.4)) / countOnTier) * (spanRad * 0.92);
      if (AISLES.some((aisle) => Math.abs(a - aisle) < 0.16)) continue;
      const u = Math.sin(a) * rMid;
      const v = -Math.cos(a) * rMid;
      const [wx, wz] = b.localToWorld(u, v);
      const localFaceYaw = Math.atan2(-(0 - u), -((sv - 1.2) - v));
      audience.push({
        wx,
        wy: baseY + seatY,
        wz,
        yaw: localFaceYaw - angleRad,
        phase: audience.length * 0.73,
        shirt: AUD_SHIRTS[audience.length % AUD_SHIRTS.length],
        skin: AUD_SKINS[audience.length % AUD_SKINS.length],
        hasLight: audience.length % 2 === 0,
      });
    }
  }

  const ACOUNT = audience.length;
  const audBodyGeo = mergeColoredParts([
    { geo: new THREE.BoxGeometry(0.28, 0.11, 0.20), col: '#28303c', y: 0.05 },
    { geo: new THREE.CylinderGeometry(0.055, 0.048, 0.34, 6), col: '#28303c', x: -0.085, y: 0.04, z: -0.16, rx: Math.PI * 0.5 },
    { geo: new THREE.CylinderGeometry(0.055, 0.048, 0.34, 6), col: '#28303c', x: 0.085, y: 0.04, z: -0.16, rx: Math.PI * 0.5 },
    { geo: new THREE.BoxGeometry(0.31, 0.40, 0.19), col: '#ffffff', y: 0.29 },
  ]);
  const audHeadGeo = mergeColoredParts([
    { geo: new THREE.SphereGeometry(0.11, 8, 6), col: '#ffffff', y: 0.09, z: -0.01 },
    { geo: new THREE.SphereGeometry(0.115, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.6), col: '#1c1714', y: 0.105, z: 0.01 },
  ]);
  const audArmGeo = mergeColoredParts([
    { geo: new THREE.CylinderGeometry(0.04, 0.034, 0.34, 6), col: '#ffffff', y: 0.15 },
    { geo: new THREE.SphereGeometry(0.032, 6, 5), col: '#d8b798', y: 0.32 },
  ]);

  const audBodyInst = new THREE.InstancedMesh(audBodyGeo, mat, ACOUNT);
  const audHeadInst = new THREE.InstancedMesh(audHeadGeo, mat, ACOUNT);
  const audArmInst = new THREE.InstancedMesh(audArmGeo, mat, ACOUNT * 2);
  for (const m of [audBodyInst, audHeadInst, audArmInst]) {
    m.castShadow = true;
    m.frustumCulled = false;
    group.add(m);
  }

  const lightHolders = audience.filter((a) => a.hasLight);
  const phoneGeo = new THREE.SphereGeometry(0.055, 6, 5);
  const phoneMat = new THREE.MeshBasicMaterial({ color: '#fff3c4' });
  const phoneLightInst = new THREE.InstancedMesh(phoneGeo, phoneMat, Math.max(1, lightHolders.length));
  phoneLightInst.frustumCulled = false;
  phoneLightInst.visible = false;
  group.add(phoneLightInst);

  for (let i = 0; i < ACOUNT; i++) {
    const a = audience[i];
    _col.set(a.shirt);
    audBodyInst.setColorAt(i, _col);
    audArmInst.setColorAt(i * 2, _col);
    audArmInst.setColorAt(i * 2 + 1, _col);
    _col.set(a.skin);
    audHeadInst.setColorAt(i, _col);
  }
  audBodyInst.instanceColor.needsUpdate = true;
  audHeadInst.instanceColor.needsUpdate = true;
  audArmInst.instanceColor.needsUpdate = true;

  // Translucent warm spotlight beams active during live band concert
  const beamGroup = new THREE.Group();
  const beamGeo = new THREE.ConeGeometry(2.1, 4.8, 16, 1, true);
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#ffe294',
    transparent: true,
    opacity: 0.18,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beams = [];
  for (const bx of [-3.2, 0, 3.2]) {
    const [wx, wz] = b.localToWorld(bx, sv - 1.8);
    const beam = new THREE.Mesh(beamGeo, beamMat);
    beam.position.set(wx, baseY + 3.72, wz);
    beamGroup.add(beam);
    beams.push(beam);
  }
  beamGroup.visible = true;
  group.add(beamGroup);

  const [stageX, stageZ] = b.localToWorld(0, sv - 1.2);
  let concertActive = true;
  let jamTime = 0;

  function setConcertActive(active) {
    concertActive = !!active;
    beamGroup.visible = concertActive;
    return concertActive;
  }

  function update(dt, isNight = false) {
    if (concertActive && dt > 0) jamTime += dt;
    const energy = concertActive ? 1.0 : 0.0;

    for (let i = 0; i < beams.length; i++) {
      beams[i].rotation.z = Math.sin(jamTime * 1.4 + i * 1.8) * 0.10 * energy;
      beams[i].rotation.x = Math.cos(jamTime * 1.1 + i * 1.2) * 0.08 * energy;
    }

    // Animate 4 band members playing instruments
    for (let i = 0; i < bandMembers.length; i++) {
      const bm = bandMembers[i];
      const p = jamTime * 3.6 + i * 1.1;
      bm.upperPivot.rotation.z = Math.sin(p * 0.5) * 0.06 * energy;
      bm.upperPivot.rotation.x = (0.04 + Math.sin(p) * 0.07) * energy;
      if (bm.instrument === 'guitar' || bm.instrument === 'bass') {
        bm.rArmPivot.rotation.x = 0.75 + Math.sin(p * 2.2) * 0.35 * energy;
        bm.rArmPivot.rotation.z = -0.35;
        bm.lArmPivot.rotation.x = 0.85;
        bm.lArmPivot.rotation.z = 0.25;
      } else if (bm.instrument === 'cajon') {
        bm.lArmPivot.rotation.x = 0.68 + Math.max(0, Math.sin(p * 2.0)) * 0.32 * energy;
        bm.rArmPivot.rotation.x = 0.68 + Math.max(0, -Math.sin(p * 2.0)) * 0.32 * energy;
      } else {
        bm.rArmPivot.rotation.x = 0.65 + Math.sin(p * 0.9) * 0.35 * energy;
        bm.lArmPivot.rotation.x = 0.45 + Math.cos(p * 0.8) * 0.22 * energy;
      }
    }

    // Animate ~56 vibing spectators + night phone flashlights
    let lightIdx = 0;
    phoneLightInst.visible = concertActive && !!isNight;
    for (let i = 0; i < ACOUNT; i++) {
      const a = audience[i];
      const p = jamTime * 3.6 + a.phase;
      const sway = Math.sin(p * 0.5) * 0.09 * energy;
      const bob = Math.sin(p) * 0.12 * energy;
      const sinY = Math.sin(a.yaw);
      const cosY = Math.cos(a.yaw);

      _eul.set(bob * 0.35, a.yaw, sway, 'YXZ');
      _quat.setFromEuler(_eul);
      _pos.set(a.wx, a.wy, a.wz);
      _m4.compose(_pos, _quat, _scl);
      audBodyInst.setMatrixAt(i, _m4);

      _eul.set(bob, a.yaw, sway * 0.5, 'YXZ');
      _quat.setFromEuler(_eul);
      _pos.set(a.wx, a.wy + 0.48, a.wz);
      _m4.compose(_pos, _quat, _scl);
      audHeadInst.setMatrixAt(i, _m4);

      // Left & right raised cheering/swaying arms
      const wave = concertActive ? -2.35 + Math.sin(p * 0.5) * 0.35 : -0.35;
      _eul.set(wave, a.yaw, 0.25 + sway * 1.4, 'YXZ');
      _quat.setFromEuler(_eul);
      _pos.set(a.wx + cosY * -0.19, a.wy + 0.43, a.wz - sinY * -0.19);
      _m4.compose(_pos, _quat, _scl);
      audArmInst.setMatrixAt(i * 2, _m4);

      _eul.set(concertActive ? wave : -0.35, a.yaw, -0.25 + sway * 1.4, 'YXZ');
      _quat.setFromEuler(_eul);
      _pos.set(a.wx + cosY * 0.19, a.wy + 0.43, a.wz - sinY * 0.19);
      _m4.compose(_pos, _quat, _scl);
      audArmInst.setMatrixAt(i * 2 + 1, _m4);

      if (a.hasLight) {
        if (phoneLightInst.visible) {
          _eul.set(0, 0, 0, 'YXZ');
          _quat.setFromEuler(_eul);
          _pos.set(
            a.wx + cosY * (-0.19 + Math.sin(p * 0.5) * 0.16),
            a.wy + 0.80 + Math.cos(p) * 0.04,
            a.wz - sinY * (-0.19 + Math.sin(p * 0.5) * 0.16)
          );
          _m4.compose(_pos, _quat, _scl);
          phoneLightInst.setMatrixAt(lightIdx++, _m4);
        } else {
          lightIdx++;
        }
      }
    }
    audBodyInst.instanceMatrix.needsUpdate = true;
    audHeadInst.instanceMatrix.needsUpdate = true;
    audArmInst.instanceMatrix.needsUpdate = true;
    if (phoneLightInst.visible) phoneLightInst.instanceMatrix.needsUpdate = true;
  }

  update(0, false);

  // Bilingual sign mounted on front edge of stage canopy facing audience (-v)
  group.add(
    createBilingualSign({
      bengali: 'মুক্তমঞ্চ · যাদবপুর',
      english: 'OPEN AIR THEATRE (OAT)',
      width: 6.2,
      height: 1.15,
      cx,
      cy: baseY,
      cz,
      angleRad,
      u: 0,
      y: 7.52,
      v: sv - 4.44,
      flipSign: true,
      sharedUniforms,
    })
  );

  return {
    group,
    stagePos: { x: stageX, z: stageZ },
    audienceCount: ACOUNT,
    bandCount: bandMembers.length,
    setConcertActive,
    isConcertActive: () => concertActive,
    update,
  };
}
