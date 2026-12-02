import * as THREE from 'three';

function appendBox(buf, cx, cy, cz, sx, sy, sz, rotY, colorHex, emissive = 0) {
  const g = new THREE.BoxGeometry(sx, sy, sz);
  const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(cx, cy, cz);
  g.applyMatrix4(m);
  const p = g.attributes.position.array;
  const n = g.attributes.normal.array;
  const idx = g.index.array;
  const c = new THREE.Color(colorHex);
  const base = buf.pos.length / 3;

  for (let i = 0; i < p.length / 3; i++) {
    buf.pos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    buf.norm.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]);
    buf.col.push(c.r, c.g, c.b);
    buf.em.push(emissive);
  }
  for (let i = 0; i < idx.length; i++) buf.idx.push(base + idx[i]);
  g.dispose();
}

function appendCyl(buf, cx, cy, cz, rt, rb, h, segs, colorHex, rotX = 0, rotZ = 0, emissive = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs);
  const e = new THREE.Euler(rotX, 0, rotZ);
  const m = new THREE.Matrix4().makeRotationFromEuler(e).setPosition(cx, cy, cz);
  g.applyMatrix4(m);
  const p = g.attributes.position.array;
  const n = g.attributes.normal.array;
  const idx = g.index.array;
  const c = new THREE.Color(colorHex);
  const base = buf.pos.length / 3;

  for (let i = 0; i < p.length / 3; i++) {
    buf.pos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    buf.norm.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]);
    buf.col.push(c.r, c.g, c.b);
    buf.em.push(emissive);
  }
  for (let i = 0; i < idx.length; i++) buf.idx.push(base + idx[i]);
  g.dispose();
}

/**
 * Builds Main Playground goalposts, Jheel Par benches/embankment,
 * and avenue streetlamps (with warm uNight lamp globes) in 1 merged draw call.
 */
export function buildCampusProps(pack, sharedUniforms, createSimpleToonMaterial) {
  const buf = { pos: [], norm: [], col: [], em: [], idx: [] };

  // 1. Main Playground football goalposts (north z = -56, south z = +56)
  for (const gz of [-56.0, 56.0]) {
    const backDir = gz < 0 ? -1.4 : 1.4;
    appendCyl(buf, -3.66, 1.22, gz, 0.06, 0.06, 2.44, 8, '#f4f2ea');
    appendCyl(buf, 3.66, 1.22, gz, 0.06, 0.06, 2.44, 8, '#f4f2ea');
    appendCyl(buf, 0, 2.44, gz, 0.06, 0.06, 7.44, 8, '#f4f2ea', 0, Math.PI * 0.5);
    // Back support frame
    appendBox(buf, -3.66, 1.20, gz + backDir, 0.06, 2.40, 0.06, 0, '#dcd8cf');
    appendBox(buf, 3.66, 1.20, gz + backDir, 0.06, 2.40, 0.06, 0, '#dcd8cf');
    appendBox(buf, 0, 2.40, gz + backDir, 7.36, 0.06, 0.06, 0, '#dcd8cf');
    appendBox(buf, -3.66, 2.40, gz + backDir * 0.5, 0.06, 0.06, 1.4, 0, '#dcd8cf');
    appendBox(buf, 3.66, 2.40, gz + backDir * 0.5, 0.06, 0.06, 1.4, 0, '#dcd8cf');
  }

  // 2. Main Playground west & south perimeter concrete benches (student hangout ledges)
  for (let bz = -42; bz <= 42; bz += 14) {
    appendBox(buf, -56.0, 0.25, bz, 0.9, 0.5, 5.2, 0, '#d8cfbe');
    appendBox(buf, -56.0, 0.52, bz, 0.98, 0.08, 5.3, 0, '#8f382e');
  }

  // 3. Jheel Par embankment wall & lakeside benches
  const jheel = pack.world.areas.find((a) => a.landmarkId === 'jheel_par');
  if (jheel?.outer?.length >= 3) {
    const ring = jheel.outer;
    for (let i = 0; i < ring.length; i++) {
      const [x0, z0] = ring[i];
      const [x1, z1] = ring[(i + 1) % ring.length];
      const len = Math.hypot(x1 - x0, z1 - z0);
      if (len < 1.5) continue;
      const mx = (x0 + x1) * 0.5, mz = (z0 + z1) * 0.5;
      const yaw = Math.atan2(x1 - x0, z1 - z0);
      appendBox(buf, mx, 0.24, mz, 0.45, 0.48, len + 0.1, yaw, '#d7cdbb');
      appendBox(buf, mx, 0.50, mz, 0.52, 0.08, len + 0.12, yaw, '#8f382e');
    }
    // Benches along west bank of Jheel Par facing the pond
    for (const bz of [-162, -150, -138]) {
      appendBox(buf, 37.5, 0.46, bz, 0.65, 0.08, 2.2, 0.08, '#8a5738');
      appendBox(buf, 37.2, 0.80, bz, 0.08, 0.55, 2.2, 0.08, '#8a5738');
      appendBox(buf, 37.5, 0.22, bz - 0.85, 0.55, 0.44, 0.12, 0.08, '#555b60');
      appendBox(buf, 37.5, 0.22, bz + 0.85, 0.55, 0.44, 0.12, 0.08, '#555b60');
    }
  }

  // 4. Campus road streetlamps (placed cleanly along campus roads every ~26m)
  let lampCount = 0;
  for (const r of pack.world.roads) {
    if (!r.inCampus || r.surface !== 'campus_road') continue;
    const pts = r.pts;
    let acc = 0;
    for (let i = 0; i < pts.length - 1 && lampCount < 65; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
      const seg = Math.hypot(bx - ax, bz - az);
      if (seg < 2) continue;
      const dx = (bx - ax) / seg, dz = (bz - az) / seg;
      const nx = -dz, nz = dx;
      for (let t = 4; t < seg && lampCount < 65; t += 26) {
        acc += 26;
        const lx = ax + dx * t + nx * (r.width * 0.5 + 1.1);
        const lz = az + dz * t + nz * (r.width * 0.5 + 1.1);
        appendCyl(buf, lx, 2.4, lz, 0.06, 0.09, 4.8, 6, '#394644');
        appendBox(buf, lx - nx * 0.35, 4.78, lz - nz * 0.35, 0.7, 0.08, 0.1, Math.atan2(nx, nz), '#394644');
        appendBox(buf, lx - nx * 0.62, 4.70, lz - nz * 0.62, 0.36, 0.14, 0.24, Math.atan2(nx, nz), '#ffe09b', 1.0);
        lampCount++;
      }
    }
  }

  if (buf.idx.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(buf.col, 3));
  geo.setAttribute('aEmissive', new THREE.Float32BufferAttribute(buf.em, 1));
  geo.setIndex(buf.idx);
  geo.computeBoundingSphere();

  const mesh = new THREE.Mesh(geo, createSimpleToonMaterial(sharedUniforms, { useEmissive: true }));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'CampusPropsMerged';
  return mesh;
}
