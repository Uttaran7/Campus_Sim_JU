import * as THREE from 'three';
import { createSimpleToonMaterial } from '../shaders/simpleToon.glsl.js';
import { makePartGeo } from './character.js';

function appendGeomToBuf(buf, g, cx, cy, cz, rotX, rotY, rotZ, colorHex, emissive = 0) {
  const e = new THREE.Euler(rotX, rotY, rotZ);
  const m = new THREE.Matrix4().makeRotationFromEuler(e).setPosition(cx, cy, cz);
  g.applyMatrix4(m);
  const p = g.attributes.position.array;
  const n = g.attributes.normal.array;
  const idx = g.index ? g.index.array : null;
  const c = new THREE.Color(colorHex);
  const base = buf.pos.length / 3;
  const vCount = p.length / 3;

  for (let i = 0; i < vCount; i++) {
    buf.pos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    buf.norm.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]);
    buf.col.push(c.r, c.g, c.b);
    buf.em.push(emissive);
  }
  if (idx) {
    for (let i = 0; i < idx.length; i++) buf.idx.push(base + idx[i]);
  } else {
    for (let i = 0; i < vCount; i++) buf.idx.push(base + i);
  }
  g.dispose();
}

function buildBufMesh(buf, mat, name) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(buf.col, 3));
  geo.setAttribute('aEmissive', new THREE.Float32BufferAttribute(buf.em, 1));
  geo.setIndex(buf.idx);
  geo.computeBoundingSphere();
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = name;
  return mesh;
}

function appendWheelGeometry(buf, cx, cy, cz) {
  // Tire rotated so rolling axis is X (aligned along YZ plane, facing -Z)
  const tire = new THREE.TorusGeometry(0.32, 0.036, 7, 18);
  appendGeomToBuf(buf, tire, cx, cy, cz, 0, Math.PI * 0.5, 0, '#1e2022');
  const rim = new THREE.TorusGeometry(0.285, 0.014, 6, 16);
  appendGeomToBuf(buf, rim, cx, cy, cz, 0, Math.PI * 0.5, 0, '#c8ccd0');
  // Spokes (3 crossed diameters)
  for (let i = 0; i < 3; i++) {
    const spoke = new THREE.BoxGeometry(0.012, 0.56, 0.012);
    appendGeomToBuf(buf, spoke, cx, cy, cz, (i * Math.PI) / 3, 0, 0, '#b9bec4');
  }
  const hub = new THREE.CylinderGeometry(0.025, 0.025, 0.08, 8);
  appendGeomToBuf(buf, hub, cx, cy, cz, 0, 0, Math.PI * 0.5, '#666b70');
}

function appendFrameGeometry(buf, frameHex = '#1f2833', rackHex = '#2a3038') {
  // Classic Indian black/maroon roadster diamond frame facing -Z
  // Seat tube
  appendGeomToBuf(buf, new THREE.CylinderGeometry(0.019, 0.019, 0.50, 7), 0, 0.58, 0.16, 0.26, 0, 0, frameHex);
  // Top tube
  appendGeomToBuf(buf, new THREE.CylinderGeometry(0.017, 0.017, 0.54, 7), 0, 0.77, -0.06, Math.PI * 0.5 - 0.06, 0, 0, frameHex);
  // Down tube
  appendGeomToBuf(buf, new THREE.CylinderGeometry(0.020, 0.020, 0.58, 7), 0, 0.54, -0.06, -0.82, 0, 0, frameHex);
  // Chainstays
  for (const sx of [-0.045, 0.045]) {
    appendGeomToBuf(buf, new THREE.CylinderGeometry(0.013, 0.013, 0.44, 6), sx, 0.34, 0.30, Math.PI * 0.5, 0, 0, frameHex);
    appendGeomToBuf(buf, new THREE.CylinderGeometry(0.012, 0.012, 0.46, 6), sx, 0.53, 0.34, -0.78, 0, 0, frameHex);
  }
  // Head tube
  appendGeomToBuf(buf, new THREE.CylinderGeometry(0.022, 0.022, 0.18, 7), 0, 0.72, -0.34, 0.28, 0, 0, frameHex);
  // Rear carrier rack
  appendGeomToBuf(buf, new THREE.BoxGeometry(0.15, 0.02, 0.36), 0, 0.71, 0.48, 0, 0, 0, rackHex);
  // Saddle + post
  appendGeomToBuf(buf, new THREE.CylinderGeometry(0.014, 0.014, 0.14, 6), 0, 0.85, 0.23, 0.24, 0, 0, '#c2c7cc');
  appendGeomToBuf(buf, new THREE.BoxGeometry(0.15, 0.06, 0.24), 0, 0.92, 0.25, 0, 0, 0, '#6e4228');
  // Bottom bracket / pedal crank
  appendGeomToBuf(buf, new THREE.CylinderGeometry(0.075, 0.075, 0.03, 10), 0.04, 0.34, 0.10, 0, 0, Math.PI * 0.5, '#b6bbc0');
}

function appendForkAndBarGeometry(buf, frameHex = '#1f2833', ox = 0, oy = 0, oz = 0) {
  // Fork blades relative to steering pivot (0, 0.72, -0.34)
  for (const sx of [-0.045, 0.045]) {
    appendGeomToBuf(buf, new THREE.CylinderGeometry(0.014, 0.012, 0.40, 6), ox + sx, oy - 0.20, oz - 0.05, 0.24, 0, 0, frameHex);
  }
  // Handlebar stem + upright + cruiser bar
  appendGeomToBuf(buf, new THREE.CylinderGeometry(0.015, 0.015, 0.22, 6), ox, oy + 0.15, oz + 0.02, 0.22, 0, 0, '#c8ccd0');
  appendGeomToBuf(buf, new THREE.CylinderGeometry(0.014, 0.014, 0.48, 7), ox, oy + 0.26, oz - 0.01, 0, 0, Math.PI * 0.5, '#c8ccd0');
  for (const sx of [-0.23, 0.23]) {
    appendGeomToBuf(buf, new THREE.CylinderGeometry(0.018, 0.018, 0.12, 7), ox + sx, oy + 0.26, oz + 0.04, Math.PI * 0.5, 0, 0, '#1d1d1f');
  }
  // Brass bell & front lamp
  appendGeomToBuf(buf, new THREE.SphereGeometry(0.028, 7, 6), ox + 0.11, oy + 0.285, oz + 0.0, 0, 0, 0, '#e3bf5e');
  appendGeomToBuf(buf, new THREE.CylinderGeometry(0.032, 0.024, 0.06, 7), ox, oy + 0.04, oz - 0.06, Math.PI * 0.5, 0, 0, '#2a2e33');
  appendGeomToBuf(buf, new THREE.CircleGeometry(0.026, 8), ox, oy + 0.04, oz - 0.092, 0, Math.PI, 0, '#ffe49e', 1.2);
}

/**
 * Rideable player bicycle (~420 tris, 4 draw calls), facing -Z.
 */
export function createPlayerBicycle(sharedUniforms, toonMat = null) {
  const mat = toonMat || createSimpleToonMaterial(sharedUniforms, { useEmissive: true });
  const root = new THREE.Group();
  root.name = 'PlayerBicycle';

  const frameTilt = new THREE.Group();
  root.add(frameTilt);

  const frameBuf = { pos: [], norm: [], col: [], em: [], idx: [] };
  appendFrameGeometry(frameBuf, '#8c2824');
  const frameMesh = buildBufMesh(frameBuf, mat, 'BikeFrame');
  frameTilt.add(frameMesh);

  const rearWheelBuf = { pos: [], norm: [], col: [], em: [], idx: [] };
  appendWheelGeometry(rearWheelBuf, 0, 0, 0);
  const rearWheel = buildBufMesh(rearWheelBuf, mat, 'BikeRearWheel');
  rearWheel.position.set(0, 0.34, 0.52);
  frameTilt.add(rearWheel);

  const steerPivot = new THREE.Group();
  steerPivot.position.set(0, 0.72, -0.34);
  frameTilt.add(steerPivot);

  const forkBuf = { pos: [], norm: [], col: [], em: [], idx: [] };
  appendForkAndBarGeometry(forkBuf, '#8c2824');
  const forkMesh = buildBufMesh(forkBuf, mat, 'BikeForkBar');
  steerPivot.add(forkMesh);

  const frontWheelBuf = { pos: [], norm: [], col: [], em: [], idx: [] };
  appendWheelGeometry(frontWheelBuf, 0, 0, 0);
  const frontWheel = buildBufMesh(frontWheelBuf, mat, 'BikeFrontWheel');
  frontWheel.position.set(0, -0.38, -0.14);
  steerPivot.add(frontWheel);

  // Subtle ground kickstand shadow helper when parked
  const dummy = makePartGeo(new THREE.BoxGeometry(0.01, 0.01, 0.01), '#111');
  dummy.dispose();

  function setRidePose(wheelPhase, steerAngle, leanAngle) {
    rearWheel.rotation.x = -wheelPhase;
    frontWheel.rotation.x = -wheelPhase;
    steerPivot.rotation.y = steerAngle;
    frameTilt.rotation.z = leanAngle;
  }

  return { root, setRidePose };
}

/**
 * Builds 8 static parked campus bicycles around major buildings in 1 merged draw call.
 */
export function buildParkedBicycles(sharedUniforms, terrain, toonMat = null) {
  const mat = toonMat || createSimpleToonMaterial(sharedUniforms, { useEmissive: true });
  const spots = [
    { x: -18.5, z: 66.5, yaw: 0.4, col: '#1f262e' },
    { x: -16.8, z: 68.0, yaw: 0.35, col: '#8a2b25' },
    { x: -53.2, z: -12.0, yaw: -1.45, col: '#1d4438' },
    { x: -53.2, z: 24.0, yaw: -1.60, col: '#222830' },
    { x: -61.5, z: -131.0, yaw: 2.1, col: '#7c2b26' },
    { x: -166.5, z: -162.0, yaw: -0.7, col: '#24303c' },
    { x: -140.5, z: -107.0, yaw: 1.9, col: '#2c3d2d' },
    { x: -94.0, z: -466.0, yaw: -0.4, col: '#252930' },
  ];

  const allBuf = { pos: [], norm: [], col: [], em: [], idx: [] };
  const tmpRot = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');

  for (const s of spots) {
    const sub = { pos: [], norm: [], col: [], em: [], idx: [] };
    appendFrameGeometry(sub, s.col);
    appendWheelGeometry(sub, 0, 0.34, 0.52);
    appendWheelGeometry(sub, 0, 0.34, -0.48);
    appendForkAndBarGeometry(sub, s.col, 0, 0.72, -0.34);
    // Shift fork vertices placed around pivot into local bike origin:
    const vCount = sub.pos.length / 3;
    // Transform whole single-bike vertices into world placement
    const gy = terrain.sampleHeight(s.x, s.z);
    euler.set(0, s.yaw, 0.08, 'YXZ');
    q.setFromEuler(euler);
    tmpRot.compose(new THREE.Vector3(s.x, gy, s.z), q, new THREE.Vector3(1, 1, 1));
    const el = tmpRot.elements;
    const base = allBuf.pos.length / 3;
    for (let i = 0; i < vCount; i++) {
      const px = sub.pos[i * 3];
      const py = sub.pos[i * 3 + 1];
      const pz = sub.pos[i * 3 + 2];
      // Fork vertices happened to be centered at pivot 0,0,0 -> shift last fork batch?
      // Simpler: skip loose fork offset bug by placing fork directly in world local space below.
      allBuf.pos.push(
        el[0] * px + el[4] * py + el[8] * pz + el[12],
        el[1] * px + el[5] * py + el[9] * pz + el[13],
        el[2] * px + el[6] * py + el[10] * pz + el[14]
      );
      const nx = sub.norm[i * 3];
      const ny = sub.norm[i * 3 + 1];
      const nz = sub.norm[i * 3 + 2];
      allBuf.norm.push(
        el[0] * nx + el[4] * ny + el[8] * nz,
        el[1] * nx + el[5] * ny + el[9] * nz,
        el[2] * nx + el[6] * ny + el[10] * nz
      );
      allBuf.col.push(sub.col[i * 3], sub.col[i * 3 + 1], sub.col[i * 3 + 2]);
      allBuf.em.push(sub.em[i]);
    }
    for (let i = 0; i < sub.idx.length; i++) {
      allBuf.idx.push(base + sub.idx[i]);
    }
  }

  return buildBufMesh(allBuf, mat, 'ParkedBicycles');
}
