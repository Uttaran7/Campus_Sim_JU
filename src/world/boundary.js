import * as THREE from 'three';
import { createSimpleToonMaterial } from '../shaders/simpleToon.glsl.js';

function distToSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  if (l2 < 1e-8) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function appendBox(buf, cx, cy, cz, sx, sy, sz, yaw, colorHex) {
  const box = new THREE.BoxGeometry(sx, sy, sz);
  const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(cx, cy, cz);
  box.applyMatrix4(m);
  const pos = box.attributes.position.array;
  const norm = box.attributes.normal.array;
  const idx = box.index.array;
  const col = new THREE.Color(colorHex);
  const base = buf.pos.length / 3;

  for (let i = 0; i < pos.length / 3; i++) {
    buf.pos.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]);
    buf.norm.push(norm[i * 3], norm[i * 3 + 1], norm[i * 3 + 2]);
    buf.col.push(col.r, col.g, col.b);
  }
  for (let i = 0; i < idx.length; i++) {
    buf.idx.push(base + idx[i]);
  }
  box.dispose();
}

/**
 * Builds the JU Main Campus perimeter boundary wall + heritage entrance gate pillars
 * in 1 merged draw call, leaving clean openings where campus roads and gates cross.
 */
export function buildCampusBoundaryWall(pack, sharedUniforms) {
  const ring = pack.world.campusBoundary || [];
  if (ring.length < 3) return null;

  const roadCrossings = pack.world.roads
    .filter((r) => r.surface === 'asphalt' || r.surface === 'campus_road')
    .map((r) => r.pts);

  const gates = pack.world.gates || [];

  function nearOpening(x, z) {
    for (const g of gates) {
      if (Math.hypot(x - g.x, z - g.z) < 9.5) return true;
    }
    for (const pts of roadCrossings) {
      for (let i = 0; i < pts.length - 1; i++) {
        if (distToSeg(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) < 6.5) return true;
      }
    }
    return false;
  }

  const buf = { pos: [], norm: [], col: [], idx: [] };
  const wallCream = '#e6d8bc';
  const oxblood = '#7d2f27';
  const ironDark = '#293033';

  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i];
    const [x1, z1] = ring[(i + 1) % ring.length];
    const segLen = Math.hypot(x1 - x0, z1 - z0);
    if (segLen < 1.0) continue;
    const dx = (x1 - x0) / segLen;
    const dz = (z1 - z0) / segLen;
    const yaw = Math.atan2(dx, dz);

    // Subdivide long wall segments into ~8m panels so openings at gates stay crisp
    const steps = Math.max(1, Math.round(segLen / 8.0));
    const subLen = segLen / steps;
    for (let s = 0; s < steps; s++) {
      const mx = x0 + dx * (s + 0.5) * subLen;
      const mz = z0 + dz * (s + 0.5) * subLen;
      if (nearOpening(mx, mz)) continue;

      // Plinth
      appendBox(buf, mx, 0.25, mz, 0.44, 0.50, subLen + 0.05, yaw, oxblood);
      // Cream plaster wall body
      appendBox(buf, mx, 1.08, mz, 0.34, 1.18, subLen + 0.02, yaw, wallCream);
      // Top coping
      appendBox(buf, mx, 1.74, mz, 0.44, 0.14, subLen + 0.05, yaw, oxblood);
      // Top wrought-iron railing bar
      appendBox(buf, mx, 2.25, mz, 0.06, 0.08, subLen, yaw, ironDark);

      // Pilaster at start of panel
      const px = x0 + dx * s * subLen;
      const pz = z0 + dz * s * subLen;
      appendBox(buf, px, 1.12, pz, 0.52, 2.24, 0.52, yaw, wallCream);
      appendBox(buf, px, 2.30, pz, 0.60, 0.16, 0.60, yaw, oxblood);
    }
  }

  // Heritage Gate Pillars at JU Gates (Gates 2, 3, 4 etc.)
  for (const g of gates) {
    for (const side of [-4.2, 4.2]) {
      appendBox(buf, g.x + side, 1.65, g.z, 0.95, 3.3, 0.95, 0, wallCream);
      appendBox(buf, g.x + side, 0.30, g.z, 1.08, 0.60, 1.08, 0, oxblood);
      appendBox(buf, g.x + side, 3.38, g.z, 1.12, 0.24, 1.12, 0, oxblood);
      appendBox(buf, g.x + side, 3.66, g.z, 0.55, 0.36, 0.55, 0, '#f3e5c8');
    }
  }

  if (buf.idx.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(buf.col, 3));
  geo.setIndex(buf.idx);
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, createSimpleToonMaterial(sharedUniforms));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'CampusBoundaryWall';
  return mesh;
}
