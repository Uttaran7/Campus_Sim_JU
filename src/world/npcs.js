import * as THREE from 'three';
import { GREEN_ZONE_CIRCLES } from '../gameplay/adda.js';

function appendPart(buf, g, cx, cy, cz, rx, ry, rz, colorHex, emissive = 0) {
  const e = new THREE.Euler(rx, ry, rz, 'YXZ');
  const m = new THREE.Matrix4().makeRotationFromEuler(e).setPosition(cx, cy, cz);
  g.applyMatrix4(m);
  const p = g.attributes.position.array;
  const n = g.attributes.normal.array;
  const idx = g.index ? g.index.array : null;
  const c = new THREE.Color(colorHex);
  const base = buf.pos.length / 3;
  const count = p.length / 3;
  for (let i = 0; i < count; i++) {
    buf.pos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    buf.norm.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]);
    buf.col.push(c.r, c.g, c.b);
    buf.em.push(emissive);
  }
  if (idx) {
    for (let i = 0; i < idx.length; i++) buf.idx.push(base + idx[i]);
  } else {
    for (let i = 0; i < count; i++) buf.idx.push(base + i);
  }
  g.dispose();
}

function appendSeatedStudent(buf, x, groundY, z, seatHeight, yaw, shirtHex, hairHex, skinHex, hasCig, cigAnchors) {
  const cos = Math.cos(yaw);
  const sin = Math.sin(yaw);
  // Local offsets (facing -Z) rotated into world
  const put = (g, lx, ly, lz, rx, ry, rz, col, em = 0) => {
    const wx = x + cos * lx + sin * lz;
    const wz = z - sin * lx + cos * lz;
    appendPart(buf, g, wx, groundY + seatHeight + ly, wz, rx, ry + yaw, rz, col, em);
  };

  // Pelvis + torso leaning slightly forward
  put(new THREE.BoxGeometry(0.28, 0.12, 0.20), 0, 0.06, 0, 0, 0, 0, '#2a3340');
  put(new THREE.BoxGeometry(0.32, 0.42, 0.20), 0, 0.30, 0, -0.08, 0, 0, shirtHex);
  // Head + hair facing -Z
  put(new THREE.SphereGeometry(0.11, 8, 6), 0, 0.62, -0.02, 0, 0, 0, skinHex);
  put(new THREE.SphereGeometry(0.116, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.6), 0, 0.635, -0.01, 0, 0, 0, hairHex);

  // Seated thighs reaching forward toward -Z & shins dropping cleanly to grass
  const thighLen = 0.36;
  const shinDrop = Math.max(0.26, seatHeight);
  for (const sx of [-0.09, 0.09]) {
    put(new THREE.CylinderGeometry(0.06, 0.052, thighLen, 6), sx, 0.04, -0.18, Math.PI * 0.5, 0, 0, '#262f3b');
    put(new THREE.CylinderGeometry(0.048, 0.042, shinDrop, 6), sx, 0.04 - shinDrop * 0.46, -0.35, -0.12, 0, 0, '#262f3b');
    put(new THREE.BoxGeometry(0.09, 0.07, 0.18), sx, -seatHeight + 0.035, -0.39, 0, 0, 0, '#ddd6c7');
  }

  // Arms resting on lap / raised slightly if smoking
  put(new THREE.CylinderGeometry(0.04, 0.035, 0.34, 6), -0.20, 0.28, -0.12, 0.65, 0, 0.12, shirtHex);
  if (hasCig) {
    put(new THREE.CylinderGeometry(0.04, 0.035, 0.34, 6), 0.20, 0.34, -0.20, 1.05, 0, -0.12, shirtHex);
    put(new THREE.CylinderGeometry(0.008, 0.008, 0.065, 5), 0.17, 0.44, -0.36, Math.PI * 0.5, 0, 0, '#f4f0e4');
    put(new THREE.SphereGeometry(0.011, 5, 4), 0.17, 0.44, -0.40, 0, 0, 0, '#ff6220', 1.3);
    const wx = x + cos * 0.17 + sin * -0.40;
    const wz = z - sin * 0.17 + cos * -0.40;
    cigAnchors.push({ x: wx, y: groundY + seatHeight + 0.46, z: wz });
  } else {
    put(new THREE.CylinderGeometry(0.04, 0.035, 0.34, 6), 0.20, 0.28, -0.12, 0.65, 0, -0.12, shirtHex);
  }
}

/**
 * Builds seated campus students at Main Playground benches, all 5 Green Zone adda circles,
 * and 3 shoreline Jheel Par wooden benches (1 merged static mesh + faint drifting smoke puffs).
 */
export function buildSeatedCampusCrowd({ terrain, toonMat }) {
  const group = new THREE.Group();
  group.name = 'CampusSeatedCrowd';

  const buf = { pos: [], norm: [], col: [], em: [], idx: [] };
  const cigAnchors = [];
  const skins = ['#c4885a', '#b67a4d', '#cf9669', '#aa6e42'];

  // 1. Main Playground west concrete benches (x = -56.0, z = -42..42) -> face East (-PI/2)
  const pgStudents = [
    { z: -42.8, shirt: '#31577a', hair: '#181412' },
    { z: -41.4, shirt: '#b64928', hair: '#1f1816' },
    { z: -28.0, shirt: '#496e46', hair: '#171413' },
    { z: -14.7, shirt: '#c98e2b', hair: '#251a14' },
    { z: -13.3, shirt: '#7b322c', hair: '#181412' },
    { z: 0.4, shirt: '#39686b', hair: '#1a1615' },
    { z: 13.4, shirt: '#823f5f', hair: '#1d1614' },
    { z: 14.8, shirt: '#d2bf94', hair: '#221a15' },
    { z: 28.0, shirt: '#2b476b', hair: '#181412' },
    { z: 41.3, shirt: '#a83c2c', hair: '#1b1615' },
    { z: 42.6, shirt: '#526149', hair: '#191413' },
  ];
  pgStudents.forEach((s, i) => {
    const gy = terrain.sampleHeight(-55.7, s.z);
    appendSeatedStudent(buf, -55.7, gy, s.z, 0.48, -Math.PI * 0.5, s.shirt, s.hair, skins[i % skins.length], false, cigAnchors);
  });

  // 2. Green Zone 5 adda circles (seated on bamboo mats looking toward each circle center)
  let sIdx = 0;
  for (const spot of GREEN_ZONE_CIRCLES) {
    for (const npc of spot.npcOffsets) {
      const nx = spot.x + npc.dx;
      const nz = spot.z + npc.dz;
      const gy = terrain.sampleHeight(nx, nz);
      const faceYaw = Math.atan2(-(spot.x - nx), -(spot.z - nz));
      appendSeatedStudent(buf, nx, gy, nz, 0.08, faceYaw, npc.shirt, npc.hair, skins[sIdx++ % skins.length], npc.hasCig, cigAnchors);
    }
  }

  // 3. Jheel Par shoreline rustic benches + seated students on verified dry west bank
  const jheelSpots = [
    { x: 27.6, z: -168.0, yaw: -Math.PI * 0.44, shirts: ['#a83c2c', '#31577a'] },
    { x: 33.4, z: -150.0, yaw: -Math.PI * 0.44, shirts: ['#c98e2b', '#496e46'] },
    { x: 39.2, z: -132.0, yaw: -Math.PI * 0.44, shirts: ['#6a4b73'] },
  ];
  for (const b of jheelSpots) {
    const gy = terrain.sampleHeight(b.x, b.z);
    const cos = Math.cos(b.yaw);
    const sin = Math.sin(b.yaw);
    const benchPart = (g, lx, ly, lz, col) => {
      const wx = b.x + cos * lx + sin * lz;
      const wz = b.z - sin * lx + cos * lz;
      appendPart(buf, g, wx, gy + ly, wz, 0, b.yaw, 0, col);
    };
    benchPart(new THREE.BoxGeometry(2.3, 0.08, 0.62), 0, 0.46, 0, '#8a5738');
    benchPart(new THREE.BoxGeometry(2.3, 0.48, 0.08), 0, 0.76, 0.27, '#8a5738');
    benchPart(new THREE.BoxGeometry(0.14, 0.44, 0.54), -0.9, 0.22, 0, '#4e5459');
    benchPart(new THREE.BoxGeometry(0.14, 0.44, 0.54), 0.9, 0.22, 0, '#4e5459');

    b.shirts.forEach((shirt, k) => {
      const sideOffset = b.shirts.length === 1 ? 0 : (k === 0 ? -0.58 : 0.58);
      const sx = b.x + cos * sideOffset;
      const sz = b.z - sin * sideOffset;
      appendSeatedStudent(buf, sx, gy, sz, 0.48, b.yaw, shirt, '#191514', skins[sIdx++ % skins.length], false, cigAnchors);
    });
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(buf.col, 3));
  geo.setAttribute('aEmissive', new THREE.Float32BufferAttribute(buf.em, 1));
  geo.setIndex(buf.idx);
  geo.computeBoundingSphere();

  const crowdMesh = new THREE.Mesh(geo, toonMat);
  crowdMesh.castShadow = true;
  crowdMesh.receiveShadow = true;
  crowdMesh.name = 'StaticSeatedStudents';
  group.add(crowdMesh);

  // Light subtle InstancedMesh smoke puffs drifting above Green Zone smokers (1 single draw call!)
  const puffGeo = new THREE.SphereGeometry(0.032, 6, 5);
  const puffMat = new THREE.MeshBasicMaterial({
    color: '#ebe6dc',
    transparent: true,
    opacity: 0.36,
    depthWrite: false,
  });
  const puffsPerCig = 3;
  const puffInst = new THREE.InstancedMesh(puffGeo, puffMat, cigAnchors.length * puffsPerCig);
  puffInst.frustumCulled = false;
  group.add(puffInst);

  const dummy = new THREE.Object3D();
  let tAccum = 0;

  function update(dt) {
    tAccum += dt;
    let idx = 0;
    for (let c = 0; c < cigAnchors.length; c++) {
      const a = cigAnchors[c];
      for (let k = 0; k < puffsPerCig; k++) {
        const life = ((tAccum * 0.42 + c * 0.19 + k * 0.33) % 1);
        dummy.position.set(
          a.x + Math.sin(tAccum * 1.1 + k + c) * 0.08 * life,
          a.y + life * 0.62,
          a.z + Math.cos(tAccum * 0.9 + k) * 0.06 * life
        );
        dummy.scale.setScalar(0.55 + life * 1.65);
        dummy.updateMatrix();
        puffInst.setMatrixAt(idx++, dummy.matrix);
      }
    }
    puffInst.instanceMatrix.needsUpdate = true;
  }

  update(0);

  return { group, update, count: sIdx + pgStudents.length };
}
