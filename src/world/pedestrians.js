import * as THREE from 'three';

const _m4 = new THREE.Matrix4();
const _nm3 = new THREE.Matrix3();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _c = new THREE.Color();
const _eul = new THREE.Euler(0, 0, 0, 'YXZ');
const _quat = new THREE.Quaternion();
const _pos = new THREE.Vector3();
const _scl = new THREE.Vector3(1, 1, 1);

function mergeWhiteBaseParts(parts) {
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
    _c.set(part.col || '#ffffff');

    for (let i = 0; i < vCount; i++) {
      _v.set(pArr[i * 3], pArr[i * 3 + 1], pArr[i * 3 + 2]).applyMatrix4(_m4);
      pos.push(_v.x, _v.y, _v.z);
      _n.set(nArr[i * 3], nArr[i * 3 + 1], nArr[i * 3 + 2]).applyMatrix3(_nm3).normalize();
      norm.push(_n.x, _n.y, _n.z);
      col.push(_c.r, _c.g, _c.b);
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

function buildSculptedPedestrianGeos() {
  // 1. Head + neck + hair (origin at neck base y=0)
  const headGeo = mergeWhiteBaseParts([
    { geo: new THREE.CylinderGeometry(0.046, 0.056, 0.09, 10), col: '#ffffff', y: 0.03 },
    { geo: new THREE.SphereGeometry(0.116, 12, 10), col: '#ffffff', y: 0.165, z: -0.004, sx: 0.92, sy: 1.07, sz: 0.97 },
    { geo: new THREE.SphereGeometry(0.120, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.63), col: '#221a16', y: 0.175, z: 0.008, sx: 0.94, sy: 1.05, sz: 1.02 },
    { geo: new THREE.SphereGeometry(0.084, 10, 7), col: '#221a16', y: 0.138, z: 0.065, sx: 1.02, sy: 0.94, sz: 0.76 },
    { geo: new THREE.SphereGeometry(0.013, 6, 5), col: '#181412', x: -0.038, y: 0.168, z: -0.108 },
    { geo: new THREE.SphereGeometry(0.013, 6, 5), col: '#181412', x: 0.038, y: 0.168, z: -0.108 },
  ]);

  // 2. Sculpted kurta/shirt torso + shoulder yoke + sling backpack/jhola silhouette (origin at waist y=0)
  const pts = [
    new THREE.Vector2(0.0, -0.06),
    new THREE.Vector2(0.185, -0.055),
    new THREE.Vector2(0.162, 0.14),
    new THREE.Vector2(0.186, 0.34),
    new THREE.Vector2(0.165, 0.44),
    new THREE.Vector2(0.062, 0.48),
  ];
  const torsoGeo = mergeWhiteBaseParts([
    { geo: new THREE.LatheGeometry(pts, 14), col: '#ffffff', sz: 0.64 },
    { geo: new THREE.CapsuleGeometry(0.050, 0.24, 5, 10), col: '#ffffff', y: 0.39, rz: Math.PI * 0.5, sy: 0.86, sz: 0.86 },
    { geo: new THREE.CapsuleGeometry(0.072, 0.16, 5, 8), col: '#3a2c24', y: 0.23, z: 0.13, sx: 1.4, sy: 1.0, sz: 0.65 },
  ]);

  // 3. Natural slightly-flexed leg + rounded sneaker (origin at hip pivot y=0)
  const legGeo = mergeWhiteBaseParts([
    { geo: new THREE.SphereGeometry(0.064, 10, 7), col: '#ffffff', y: 0 },
    { geo: new THREE.CylinderGeometry(0.064, 0.051, 0.38, 10), col: '#ffffff', y: -0.19, z: -0.01, rx: 0.05 },
    { geo: new THREE.CylinderGeometry(0.050, 0.039, 0.38, 10), col: '#ffffff', y: -0.56, z: 0.005, rx: -0.06 },
    { geo: new THREE.CapsuleGeometry(0.041, 0.095, 5, 8), col: '#e8e4da', y: -0.78, z: -0.045, rx: Math.PI * 0.5, sx: 1.06, sy: 0.82 },
  ]);

  // 4. Gently bent arm (elbow angled slightly forward toward -Z, origin at shoulder y=0)
  const armGeo = mergeWhiteBaseParts([
    { geo: new THREE.SphereGeometry(0.045, 9, 7), col: '#ffffff', y: 0 },
    { geo: new THREE.CylinderGeometry(0.044, 0.036, 0.24, 9), col: '#ffffff', y: -0.12 },
    { geo: new THREE.CylinderGeometry(0.035, 0.028, 0.22, 9), col: '#ffffff', y: -0.32, z: -0.045, rx: 0.40 },
    { geo: new THREE.SphereGeometry(0.032, 7, 6), col: '#d8b798', y: -0.43, z: -0.095 },
  ]);

  return { headGeo, torsoGeo, legGeo, armGeo };
}

function buildRoadGraph(rawRoads) {
  const roads = [];
  for (const r of rawRoads || []) {
    if (!r.inCampus || !r.pts || r.pts.length < 2) continue;
    const pts = r.pts;
    const segLens = [];
    const cum = [0];
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const d = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      segLens.push(d);
      total += d;
      cum.push(total);
    }
    if (total < 18) continue;
    roads.push({
      pts,
      cum,
      len: total,
      width: r.width || 4.0,
      startConn: [],
      endConn: [],
    });
  }

  // Connect road endpoints within 14m so walkers flow naturally across intersections
  for (let i = 0; i < roads.length; i++) {
    const a0 = roads[i].pts[0];
    const a1 = roads[i].pts[roads[i].pts.length - 1];
    for (let j = 0; j < roads.length; j++) {
      if (i === j) continue;
      const b0 = roads[j].pts[0];
      const b1 = roads[j].pts[roads[j].pts.length - 1];
      if (Math.hypot(a0[0] - b0[0], a0[1] - b0[1]) < 14) roads[i].startConn.push({ road: j, dir: 1 });
      if (Math.hypot(a0[0] - b1[0], a0[1] - b1[1]) < 14) roads[i].startConn.push({ road: j, dir: -1 });
      if (Math.hypot(a1[0] - b0[0], a1[1] - b0[1]) < 14) roads[i].endConn.push({ road: j, dir: 1 });
      if (Math.hypot(a1[0] - b1[0], a1[1] - b1[1]) < 14) roads[i].endConn.push({ road: j, dir: -1 });
    }
  }
  return roads;
}

function sampleRoad(road, s, out) {
  const clamped = Math.max(0, Math.min(road.len, s));
  const cum = road.cum;
  let seg = 0;
  while (seg < cum.length - 2 && cum[seg + 1] < clamped) seg++;
  const d0 = cum[seg];
  const d1 = cum[seg + 1];
  const span = Math.max(1e-4, d1 - d0);
  const t = (clamped - d0) / span;
  const p0 = road.pts[seg];
  const p1 = road.pts[seg + 1];
  const dx = p1[0] - p0[0];
  const dz = p1[1] - p0[1];
  const l = Math.hypot(dx, dz) || 1;
  out.x = p0[0] + dx * t;
  out.z = p0[1] + dz * t;
  out.tx = dx / l;
  out.tz = dz / l;
}

/**
 * 220 animated college students strolling campus roads (pairs, trios & solo walkers)
 * rendered in 5 InstancedMesh draw calls using SimpleToon instancing,
 * plus smooth local crowd density tracking for street chatter audio.
 */
export function createCampusPedestrians({ pack, terrain, toonMat }) {
  const group = new THREE.Group();
  group.name = 'CampusRoadPedestrians';

  const roads = buildRoadGraph(pack.world.roads);
  if (roads.length === 0) {
    return { group, update() {}, count: 0, getCrowdLevel: () => 0 };
  }

  // Prefer busy central campus avenues & distribute proportionally to road length
  const BUSY_WEIGHT = (r) => {
    const midX = (r.pts[0][0] + r.pts[r.pts.length - 1][0]) * 0.5;
    const midZ = (r.pts[0][1] + r.pts[r.pts.length - 1][1]) * 0.5;
    const coreBonus = Math.hypot(midX + 65, midZ + 110) < 230 ? 2.15 : 0.70;
    return r.len * coreBonus;
  };
  const weightedPool = [];
  roads.forEach((r, idx) => {
    const slots = Math.max(1, Math.round(BUSY_WEIGHT(r) / 45));
    for (let k = 0; k < slots; k++) weightedPool.push(idx);
  });

  const COUNT = 220;
  const geos = buildSculptedPedestrianGeos();

  const headMesh = new THREE.InstancedMesh(geos.headGeo, toonMat, COUNT);
  const torsoMesh = new THREE.InstancedMesh(geos.torsoGeo, toonMat, COUNT);
  const lLegMesh = new THREE.InstancedMesh(geos.legGeo, toonMat, COUNT);
  const rLegMesh = new THREE.InstancedMesh(geos.legGeo, toonMat, COUNT);
  const armMesh = new THREE.InstancedMesh(geos.armGeo, toonMat, COUNT * 2);

  for (const m of [headMesh, torsoMesh, lLegMesh, rLegMesh, armMesh]) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
  }

  const SKINS = ['#d8a175', '#be8356', '#a4693f', '#8d552f'];
  const SHIRTS = [
    '#b3432b', '#ebe3d2', '#28587b', '#41694a', '#c98e2b',
    '#5d3962', '#2d323a', '#8e3854', '#336c6e', '#d6785c',
    '#547a46', '#7a6354', '#c9b496',
  ];
  const PANTS = ['#26303d', '#1d2024', '#635340', '#313d4d', '#4b453f', '#25352e'];

  let rng = 2026;
  const rand = () => {
    rng = (rng * 1664525 + 1013904223) >>> 0;
    return rng / 4294967296;
  };

  const agents = [];
  const tmpCol = new THREE.Color();
  let crowdLevel = 0;

  // Build 36 chatting walking pairs (0..71), 14 walking trios (72..113), and 106 solo strollers (114..219)
  for (let i = 0; i < COUNT; i++) {
    let leaderIdx = -1;
    let sideOffset = 0;
    let sLag = 0;
    let chatSide = 0;

    if (i < 72) {
      if (i % 2 === 1) {
        leaderIdx = i - 1;
        sideOffset = agents[leaderIdx].sideOffset + (agents[leaderIdx].sideOffset > 0 ? -0.78 : 0.78);
        sLag = 0.12;
        chatSide = agents[leaderIdx].sideOffset > 0 ? 1 : -1;
      } else {
        chatSide = 0;
      }
    } else if (i < 114) {
      const slot = (i - 72) % 3;
      if (slot === 1) {
        leaderIdx = i - 1;
        sideOffset = agents[leaderIdx].sideOffset + (agents[leaderIdx].sideOffset > 0 ? -0.76 : 0.76);
        sLag = 0.25;
        chatSide = agents[leaderIdx].sideOffset > 0 ? 1 : -1;
      } else if (slot === 2) {
        leaderIdx = i - 2;
        sideOffset = agents[leaderIdx].sideOffset + (agents[leaderIdx].sideOffset > 0 ? -0.38 : 0.38);
        sLag = 1.15;
        chatSide = agents[leaderIdx].sideOffset > 0 ? -1 : 1;
      }
    }

    const hasLeader = leaderIdx >= 0;
    const roadIdx = hasLeader
      ? agents[leaderIdx].roadIdx
      : weightedPool[Math.floor(rand() * weightedPool.length)];
    const road = roads[roadIdx];
    const dir = hasLeader ? agents[leaderIdx].dir : rand() > 0.5 ? 1 : -1;
    const s = hasLeader ? agents[leaderIdx].s : (0.04 + 0.92 * rand()) * road.len;
    const speed = hasLeader ? agents[leaderIdx].speed : 1.16 + rand() * 0.54;
    if (!hasLeader) {
      sideOffset = (rand() > 0.5 ? 1 : -1) * Math.min(1.6, road.width * 0.24);
      if (i < 72 || i < 114) chatSide = sideOffset > 0 ? -1 : 1;
    }

    const skinHex = SKINS[i % SKINS.length];
    const shirtHex = SHIRTS[(i * 3 + Math.floor(rand() * 3)) % SHIRTS.length];
    const pantHex = PANTS[i % PANTS.length];

    tmpCol.set(skinHex);
    headMesh.setColorAt(i, tmpCol);
    tmpCol.set(shirtHex);
    torsoMesh.setColorAt(i, tmpCol);
    armMesh.setColorAt(i * 2, tmpCol);
    armMesh.setColorAt(i * 2 + 1, tmpCol);
    tmpCol.set(pantHex);
    lLegMesh.setColorAt(i, tmpCol);
    rLegMesh.setColorAt(i, tmpCol);

    agents.push({
      idx: i,
      roadIdx,
      s,
      dir,
      speed,
      sideOffset,
      avoidOffset: 0,
      phase: hasLeader ? agents[leaderIdx].phase + (sLag > 0.5 ? 1.7 : 0.9) : rand() * Math.PI * 2,
      leaderIdx,
      sLag,
      chatSide,
      yaw: 0,
      hasYaw: false,
    });
  }

  for (const m of [headMesh, torsoMesh, lLegMesh, rLegMesh, armMesh]) {
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  // Reusable zero-GC objects for per-frame updates
  const roadSample = { x: 0, z: 0, tx: 0, tz: 1 };
  const pPos = new THREE.Vector3();
  const pQuat = new THREE.Quaternion();
  const pEul = new THREE.Euler(0, 0, 0, 'YXZ');
  const pScl = new THREE.Vector3(1, 1, 1);

  function update(dt, playerX = 9999, playerZ = 9999) {
    let nearWeight = 0;

    for (let i = 0; i < agents.length; i++) {
      const a = agents[i];
      const road = roads[a.roadIdx];

      if (a.leaderIdx >= 0) {
        const leader = agents[a.leaderIdx];
        a.roadIdx = leader.roadIdx;
        a.dir = leader.dir;
        const lRoad = roads[leader.roadIdx];
        a.s = Math.max(0, Math.min(lRoad.len, leader.s - leader.dir * a.sLag));
      } else if (dt > 0) {
        a.s += a.dir * a.speed * dt;
        if (a.s >= road.len) {
          if (road.endConn.length > 0 && rand() > 0.25) {
            const pick = road.endConn[Math.floor(rand() * road.endConn.length)];
            a.roadIdx = pick.road;
            a.dir = pick.dir;
            a.s = pick.dir > 0 ? 0.5 : roads[pick.road].len - 0.5;
          } else {
            a.s = road.len;
            a.dir = -1;
          }
        } else if (a.s <= 0) {
          if (road.startConn.length > 0 && rand() > 0.25) {
            const pick = road.startConn[Math.floor(rand() * road.startConn.length)];
            a.roadIdx = pick.road;
            a.dir = pick.dir;
            a.s = pick.dir > 0 ? 0.5 : roads[pick.road].len - 0.5;
          } else {
            a.s = 0;
            a.dir = 1;
          }
        }
      }

      const activeRoad = roads[a.roadIdx];
      sampleRoad(activeRoad, a.s, roadSample);

      const moveTx = roadSample.tx * a.dir;
      const moveTz = roadSample.tz * a.dir;
      const nx = -roadSample.tz;
      const nz = roadSample.tx;

      // Gentle sidestep around player so pedestrians don't clip through you
      const baseX = roadSample.x + nx * a.sideOffset;
      const baseZ = roadSample.z + nz * a.sideOffset;
      const pdx = baseX - playerX;
      const pdz = baseZ - playerZ;
      const pDist = Math.hypot(pdx, pdz);
      if (pDist < 28) {
        nearWeight += 1 - pDist / 28;
      } else if (pDist < 55) {
        nearWeight += (1 - (pDist - 28) / 27) * 0.25;
      }

      let targetAvoid = 0;
      if (pDist < 2.4 && pDist > 0.05) {
        const sideDot = (pdx * nx + pdz * nz) >= 0 ? 1 : -1;
        targetAvoid = sideDot * (2.4 - pDist) * 0.75;
      }
      a.avoidOffset += (targetAvoid - a.avoidOffset) * (dt > 0 ? Math.min(1, dt * 8) : 1);

      const wx = baseX + nx * a.avoidOffset;
      const wz = baseZ + nz * a.avoidOffset;
      const gy = terrain.sampleHeight(wx, wz);

      const targetYaw = Math.atan2(-moveTx, -moveTz);
      if (!a.hasYaw || dt <= 0) {
        a.yaw = targetYaw;
        a.hasYaw = true;
      } else {
        let diff = targetYaw - a.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        a.yaw += diff * Math.min(1, dt * 7);
      }

      if (dt > 0) a.phase += a.speed * dt * 2.45;
      const sw = Math.sin(a.phase);
      const bob = -Math.cos(a.phase * 2) * 0.022;
      const hipY = gy + 0.84 + bob;
      const sinY = Math.sin(a.yaw);
      const cosY = Math.cos(a.yaw);
      const chatLook = a.chatSide ? Math.sin(a.phase * 0.28) * 0.22 * a.chatSide : 0;

      // Torso (waist at hipY)
      pEul.set(-0.04, a.yaw + sw * 0.10, 0, 'YXZ');
      pQuat.setFromEuler(pEul);
      pPos.set(wx, hipY, wz);
      _m4.compose(pPos, pQuat, _scl);
      torsoMesh.setMatrixAt(i, _m4);

      // Head (neck base at hipY + 0.49)
      pEul.set(0.02, a.yaw - sw * 0.04 + chatLook, 0, 'YXZ');
      pQuat.setFromEuler(pEul);
      pPos.set(wx, hipY + 0.49, wz);
      _m4.compose(pPos, pQuat, _scl);
      headMesh.setMatrixAt(i, _m4);

      // Legs (local hip offsets ±0.088 rotated into world around Y)
      pEul.set(sw * 0.48, a.yaw, 0, 'YXZ');
      pQuat.setFromEuler(pEul);
      pPos.set(wx + cosY * -0.088, hipY - 0.02, wz - sinY * -0.088);
      _m4.compose(pPos, pQuat, _scl);
      lLegMesh.setMatrixAt(i, _m4);

      pEul.set(-sw * 0.48, a.yaw, 0, 'YXZ');
      pQuat.setFromEuler(pEul);
      pPos.set(wx + cosY * 0.088, hipY - 0.02, wz - sinY * 0.088);
      _m4.compose(pPos, pQuat, _scl);
      rLegMesh.setMatrixAt(i, _m4);

      // Arms (shoulders at ±0.192, height hipY + 0.41)
      pEul.set(-sw * 0.36, a.yaw, 0.06, 'YXZ');
      pQuat.setFromEuler(pEul);
      pPos.set(wx + cosY * -0.192, hipY + 0.41, wz - sinY * -0.192);
      _m4.compose(pPos, pQuat, _scl);
      armMesh.setMatrixAt(i * 2, _m4);

      pEul.set(sw * 0.36, a.yaw, -0.06, 'YXZ');
      pQuat.setFromEuler(pEul);
      pPos.set(wx + cosY * 0.192, hipY + 0.41, wz - sinY * 0.192);
      _m4.compose(pPos, pQuat, _scl);
      armMesh.setMatrixAt(i * 2 + 1, _m4);
    }

    // Social hub bonuses near AC Canteen / Milan Da, Green Zone & Main Playground
    const dMilan = Math.hypot(playerX + 113.8, playerZ + 258.5);
    if (dMilan < 16) nearWeight += 2.2 * (1 - dMilan / 16);
    const dGz = Math.hypot(playerX + 152.0, playerZ + 108.0);
    if (dGz < 22) nearWeight += 2.5 * (1 - dGz / 22);
    const dPg = Math.hypot(playerX + 58.0, playerZ + 16.0);
    if (dPg < 20) nearWeight += 1.6 * (1 - dPg / 20);

    const targetCrowd = Math.min(1, nearWeight / 3.2);
    crowdLevel += (targetCrowd - crowdLevel) * (dt > 0 ? Math.min(1, dt * 2.5) : 1);

    headMesh.instanceMatrix.needsUpdate = true;
    torsoMesh.instanceMatrix.needsUpdate = true;
    lLegMesh.instanceMatrix.needsUpdate = true;
    rLegMesh.instanceMatrix.needsUpdate = true;
    armMesh.instanceMatrix.needsUpdate = true;
  }

  update(0);

  return { group, update, count: COUNT, getCrowdLevel: () => crowdLevel };
}
