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

function buildDogGeos() {
  // Facing -Z, grounded origin at hip/shoulder center (torso center y = 0.40)
  const bodyGeo = mergeWhiteBaseParts([
    // Torso & chest
    { geo: new THREE.CapsuleGeometry(0.145, 0.34, 6, 12), col: '#ffffff', y: 0.40, z: 0.02, rx: Math.PI * 0.5, sy: 0.94 },
    { geo: new THREE.SphereGeometry(0.155, 10, 8), col: '#ffffff', y: 0.41, z: -0.14, sx: 0.96, sy: 1.02, sz: 1.04 },
    // Neck & red campus collar
    { geo: new THREE.CylinderGeometry(0.095, 0.125, 0.16, 10), col: '#ffffff', y: 0.52, z: -0.22, rx: 0.45 },
    { geo: new THREE.TorusGeometry(0.105, 0.018, 6, 12), col: '#8f251e', y: 0.50, z: -0.21, rx: Math.PI * 0.5 + 0.45 },
    // Head & snout & nose & eyes
    { geo: new THREE.SphereGeometry(0.122, 12, 10), col: '#ffffff', y: 0.62, z: -0.27, sx: 0.94, sy: 0.96, sz: 1.04 },
    { geo: new THREE.CapsuleGeometry(0.052, 0.085, 5, 8), col: '#ffffff', y: 0.59, z: -0.39, rx: Math.PI * 0.5, sx: 0.95, sy: 0.85 },
    { geo: new THREE.SphereGeometry(0.024, 6, 5), col: '#1a1513', y: 0.61, z: -0.46 },
    { geo: new THREE.SphereGeometry(0.016, 6, 5), col: '#161210', x: -0.052, y: 0.65, z: -0.37 },
    { geo: new THREE.SphereGeometry(0.016, 6, 5), col: '#161210', x: 0.052, y: 0.65, z: -0.37 },
    // Floppy desi dog ears
    { geo: new THREE.CapsuleGeometry(0.036, 0.075, 5, 8), col: '#d4cabd', x: -0.11, y: 0.61, z: -0.24, rx: 0.2, rz: 0.42, sx: 0.55 },
    { geo: new THREE.CapsuleGeometry(0.036, 0.075, 5, 8), col: '#d4cabd', x: 0.11, y: 0.61, z: -0.24, rx: 0.2, rz: -0.42, sx: 0.55 },
  ]);

  // Curled desi tail pivoting from (0, 0, 0) rump upward
  const tailGeo = mergeWhiteBaseParts([
    { geo: new THREE.CapsuleGeometry(0.024, 0.18, 5, 8), col: '#ffffff', y: 0.09, z: 0.06, rx: -0.62 },
    { geo: new THREE.CapsuleGeometry(0.020, 0.10, 5, 8), col: '#ffffff', y: 0.19, z: 0.08, rx: 0.35 },
  ]);

  // Slender leg (origin at top hip/shoulder joint)
  const legGeo = mergeWhiteBaseParts([
    { geo: new THREE.CylinderGeometry(0.038, 0.024, 0.31, 8), col: '#ffffff', y: -0.155 },
    { geo: new THREE.CapsuleGeometry(0.025, 0.025, 4, 6), col: '#ffffff', y: -0.31, z: -0.015, rx: Math.PI * 0.5 },
  ]);

  return { bodyGeo, tailGeo, legGeo };
}

function buildCatGeos() {
  const bodyGeo = mergeWhiteBaseParts([
    { geo: new THREE.CapsuleGeometry(0.092, 0.24, 6, 10), col: '#ffffff', y: 0.24, z: 0.01, rx: Math.PI * 0.5, sy: 0.94 },
    { geo: new THREE.TorusGeometry(0.068, 0.013, 6, 12), col: '#9e2b24', y: 0.29, z: -0.14, rx: Math.PI * 0.5 + 0.35 },
    { geo: new THREE.SphereGeometry(0.088, 12, 10), col: '#ffffff', y: 0.36, z: -0.18, sx: 1.0, sy: 0.94, sz: 0.96 },
    { geo: new THREE.SphereGeometry(0.034, 8, 6), col: '#ffffff', y: 0.34, z: -0.255, sx: 1.2, sy: 0.8 },
    { geo: new THREE.SphereGeometry(0.014, 5, 4), col: '#d4747e', y: 0.345, z: -0.285 },
    { geo: new THREE.SphereGeometry(0.013, 6, 5), col: '#181412', x: -0.036, y: 0.375, z: -0.255 },
    { geo: new THREE.SphereGeometry(0.013, 6, 5), col: '#181412', x: 0.036, y: 0.375, z: -0.255 },
    // Pointed triangular kitty ears
    { geo: new THREE.ConeGeometry(0.034, 0.082, 4), col: '#ffffff', x: -0.056, y: 0.455, z: -0.17, ry: Math.PI * 0.25, rz: 0.18 },
    { geo: new THREE.ConeGeometry(0.034, 0.082, 4), col: '#ffffff', x: 0.056, y: 0.455, z: -0.17, ry: Math.PI * 0.25, rz: -0.18 },
  ]);

  const tailGeo = mergeWhiteBaseParts([
    { geo: new THREE.CapsuleGeometry(0.016, 0.18, 5, 8), col: '#ffffff', y: 0.10, z: 0.04, rx: -0.35 },
    { geo: new THREE.CapsuleGeometry(0.014, 0.09, 4, 6), col: '#ffffff', y: 0.21, z: 0.06, rx: 0.25 },
  ]);

  const legGeo = mergeWhiteBaseParts([
    { geo: new THREE.CylinderGeometry(0.025, 0.018, 0.19, 7), col: '#ffffff', y: -0.095 },
    { geo: new THREE.SphereGeometry(0.020, 6, 5), col: '#ffffff', y: -0.19, z: -0.01 },
  ]);

  return { bodyGeo, tailGeo, legGeo };
}

const PET_DEFS = [
  // 7 Campus Dogs along campus roads & landmarks (Bhulu right near Aurobindo spawn!)
  { id: 'bhulu', kind: 'dog', name: 'Bhulu', coat: '#d49a5a', ax: -21, az: 75, bx: -6, bz: 79, quips: ['Bhulu leans into your hand with a huge desi-dog smile!', 'Bhulu does a happy stretch outside Aurobindo Bhavan.'] },
  { id: 'biscuit', kind: 'dog', name: 'Biscuit', coat: '#e5c589', ax: -44, az: 62, bx: -47, bz: 42, quips: ['Biscuit thumps a tail loudly on the campus avenue.', 'Biscuit inspects your shoes and decides you are friend-shaped.'] },
  { id: 'comrade', kind: 'dog', name: 'Comrade', coat: '#a85b36', ax: -112, az: -94, bx: -129, bz: -96, quips: ['Comrade approves of all student proletariat passing Green Zone.', 'Comrade demands five extra belly rubs near Cha-er Dokan.'] },
  { id: 'kalu', kind: 'dog', name: 'Kalu', coat: '#332f2c', ax: -85, az: -24, bx: -98, bz: -12, quips: ['Kalu wags furiously near Blue Earth Workshop!', 'Kalu drops an invisible stick at your sneakers.'] },
  { id: 'sheru', kind: 'dog', name: 'Sheru', coat: '#965833', ax: -138, az: -182, bx: -116, bz: -188, quips: ['Sheru greets you outside Gandhi Bhavan & TEQIP.', 'Sheru rests a warm chin on your hand!'] },
  { id: 'ladoo', kind: 'dog', name: 'Ladoo', coat: '#c99d6a', ax: 24, az: -145, bx: 31, bz: -162, quips: ['Ladoo enjoys the cool Jheel Par lake breeze with you.', 'Ladoo gives a gentle, cheerful woof!'] },
  { id: 'bagha', kind: 'dog', name: 'Bagha', coat: '#b06c3c', ax: -118, az: -454, bx: -95, bz: -450, quips: ['Bagha is already front-row guard at OAT!', 'Bagha wags so hard his whole hips wiggle.'] },

  // 5 Campus Cats patrolling roads & porticos (Mishi right near Aurobindo front!)
  { id: 'mishi', kind: 'cat', name: 'Mishi', coat: '#d47a38', ax: -30, az: 68, bx: -21, bz: 72, quips: ['Mishi purrs softly and weaves in a figure-eight around your ankles.', 'Mishi blinks slowly — peak Jadavpur cat blessing.'] },
  { id: 'puchki', kind: 'cat', name: 'Puchki', coat: '#e8decb', ax: -54.5, az: 12, bx: -54.5, bz: -6, quips: ['Puchki watches the football match with dignified cat indifference.', 'Puchki nudges your hand under the Main Playground trees.'] },
  { id: 'chini', kind: 'cat', name: 'Chini', coat: '#ede9e0', ax: -74, az: -178, bx: -62, bz: -184, quips: ['Chini guards Central Library quietly in the late afternoon sun.', 'Chini gives a tiny polite "mrrp!"'] },
  { id: 'billi_di', kind: 'cat', name: 'Billi-di', coat: '#7c8087', ax: -140, az: -96, bx: -152, bz: -107, quips: ['Billi-di has attended 6 years of Green Zone adda sessions.', 'Billi-di allows exactly three respectful chin scratches.'] },
  { id: 'nantu', kind: 'cat', name: 'Nantu', coat: '#45484f', ax: -204, az: -355, bx: -190, bz: -346, quips: ['Nantu lounges majestically along the Subarna Jayanti path.', 'Nantu stretches every single toe bean when petted!'] },
];

/**
 * 7 Campus Indie Dogs + 5 Campus Cats with patrol AI, head-look, petting (E),
 * Parle-G / fish treats (F) with golden sparkle & heart particles, and temporary follow behavior.
 */
export function createCampusPets({ terrain, collision, toonMat }) {
  const group = new THREE.Group();
  group.name = 'CampusDogsAndCats';

  const dogs = PET_DEFS.filter((d) => d.kind === 'dog');
  const cats = PET_DEFS.filter((d) => d.kind === 'cat');
  const dogGeos = buildDogGeos();
  const catGeos = buildCatGeos();

  const dogBody = new THREE.InstancedMesh(dogGeos.bodyGeo, toonMat, dogs.length);
  const dogTail = new THREE.InstancedMesh(dogGeos.tailGeo, toonMat, dogs.length);
  const dogLegs = new THREE.InstancedMesh(dogGeos.legGeo, toonMat, dogs.length * 4);

  const catBody = new THREE.InstancedMesh(catGeos.bodyGeo, toonMat, cats.length);
  const catTail = new THREE.InstancedMesh(catGeos.tailGeo, toonMat, cats.length);
  const catLegs = new THREE.InstancedMesh(catGeos.legGeo, toonMat, cats.length * 4);

  for (const m of [dogBody, dogTail, dogLegs, catBody, catTail, catLegs]) {
    m.castShadow = true;
    m.receiveShadow = true;
    m.frustumCulled = false;
    group.add(m);
  }

  // Warm heart & treat sparkle particle pool (1 InstancedMesh)
  const SPARKLE_COUNT = 24;
  const sparkleGeo = new THREE.OctahedronGeometry(0.055, 0);
  const sparkleMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
  const sparkleMesh = new THREE.InstancedMesh(sparkleGeo, sparkleMat, SPARKLE_COUNT);
  sparkleMesh.frustumCulled = false;
  group.add(sparkleMesh);

  const tmpCol = new THREE.Color();
  const animals = [];

  dogs.forEach((d, k) => {
    tmpCol.set(d.coat);
    dogBody.setColorAt(k, tmpCol);
    dogTail.setColorAt(k, tmpCol);
    for (let l = 0; l < 4; l++) dogLegs.setColorAt(k * 4 + l, tmpCol);
    animals.push({
      ...d,
      idx: animals.length,
      kindIdx: k,
      x: (d.ax + d.bx) * 0.5,
      z: (d.az + d.bz) * 0.5,
      yaw: Math.atan2(-(d.bx - d.ax), -(d.bz - d.az)),
      toB: true,
      pauseTimer: 0.4 + k * 0.25,
      stepPhase: k * 1.3,
      wagPhase: k * 0.9,
      exciteTimer: 0,
      followTimer: 0,
      hopTimer: 0,
      quipCursor: 0,
    });
  });

  cats.forEach((d, k) => {
    tmpCol.set(d.coat);
    catBody.setColorAt(k, tmpCol);
    catTail.setColorAt(k, tmpCol);
    for (let l = 0; l < 4; l++) catLegs.setColorAt(k * 4 + l, tmpCol);
    animals.push({
      ...d,
      idx: animals.length,
      kindIdx: k,
      x: (d.ax + d.bx) * 0.5,
      z: (d.az + d.bz) * 0.5,
      yaw: Math.atan2(-(d.bx - d.ax), -(d.bz - d.az)),
      toB: false,
      pauseTimer: 0.8 + k * 0.35,
      stepPhase: k * 1.1,
      wagPhase: k * 0.7,
      exciteTimer: 0,
      followTimer: 0,
      hopTimer: 0,
      quipCursor: 0,
    });
  });

  for (const m of [dogBody, dogTail, dogLegs, catBody, catTail, catLegs]) {
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  const sparkles = [];
  for (let i = 0; i < SPARKLE_COUNT; i++) {
    sparkles.push({ active: false, life: 0, maxLife: 1.2, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0 });
    tmpCol.set('#ff6496');
    sparkleMesh.setColorAt(i, tmpCol);
  }
  if (sparkleMesh.instanceColor) sparkleMesh.instanceColor.needsUpdate = true;
  let sparkleCursor = 0;

  function emitSparkles(wx, wy, wz, colorHex, count = 6) {
    tmpCol.set(colorHex);
    for (let k = 0; k < count; k++) {
      const s = sparkles[sparkleCursor % SPARKLE_COUNT];
      sparkleMesh.setColorAt(sparkleCursor % SPARKLE_COUNT, tmpCol);
      sparkleCursor++;
      const ang = (k / count) * Math.PI * 2 + Math.random() * 0.4;
      s.active = true;
      s.life = 0;
      s.maxLife = 1.05 + Math.random() * 0.35;
      s.x = wx + Math.cos(ang) * 0.14;
      s.y = wy;
      s.z = wz + Math.sin(ang) * 0.14;
      s.vx = Math.cos(ang) * 0.38;
      s.vy = 0.85 + Math.random() * 0.45;
      s.vz = Math.sin(ang) * 0.38;
    }
    if (sparkleMesh.instanceColor) sparkleMesh.instanceColor.needsUpdate = true;
  }

  function findNearestPet(px, pz, maxDist = 3.8) {
    let best = null;
    let bestD = maxDist;
    for (const a of animals) {
      const d = Math.hypot(a.x - px, a.z - pz);
      if (d < bestD) {
        bestD = d;
        best = a;
      }
    }
    return best;
  }

  function petAnimal(pet) {
    const a = typeof pet === 'number' ? animals[pet] : animals[pet?.idx ?? 0];
    if (!a) return '';
    a.exciteTimer = 3.2;
    a.hopTimer = 0.45;
    const gy = terrain.sampleHeight(a.x, a.z);
    emitSparkles(a.x, gy + (a.kind === 'dog' ? 0.72 : 0.48), a.z, '#ff689b', 7);
    const msg = a.quips[a.quipCursor % a.quips.length];
    a.quipCursor++;
    return msg;
  }

  function giveTreat(pet) {
    const a = typeof pet === 'number' ? animals[pet] : animals[pet?.idx ?? 0];
    if (!a) return '';
    a.exciteTimer = 4.5;
    a.followTimer = 11.0;
    a.hopTimer = 0.75;
    const gy = terrain.sampleHeight(a.x, a.z);
    emitSparkles(a.x, gy + (a.kind === 'dog' ? 0.72 : 0.48), a.z, '#ffcb47', 8);
    return a.kind === 'dog'
      ? `${a.name} gobbled the Parle-G biscuit and wants to trot beside you!`
      : `${a.name} loved the fish treat and is tagging along with you!`;
  }

  const pPos = new THREE.Vector3();
  const pQuat = new THREE.Quaternion();
  const pEul = new THREE.Euler(0, 0, 0, 'YXZ');
  const pScl = new THREE.Vector3(1, 1, 1);

  function update(dt, playerX = 9999, playerZ = 9999) {
    for (const a of animals) {
      if (dt > 0) {
        if (a.exciteTimer > 0) a.exciteTimer = Math.max(0, a.exciteTimer - dt);
        if (a.followTimer > 0) a.followTimer = Math.max(0, a.followTimer - dt);
        if (a.hopTimer > 0) a.hopTimer = Math.max(0, a.hopTimer - dt);
      }

      const dPlayer = Math.hypot(playerX - a.x, playerZ - a.z);
      let moving = false;

      if (dt > 0) {
        if (a.followTimer > 0 && dPlayer > 2.15 && dPlayer < 35) {
          // Follow behind/beside player happily
          const dx = playerX - a.x;
          const dz = playerZ - a.z;
          const d = Math.max(0.01, dPlayer);
          const spd = a.kind === 'dog' ? 3.2 : 2.5;
          const step = Math.min(spd * dt, d - 1.95);
          if (step > 0.005) {
            if (collision) {
              const res = collision.resolveMove(a.x, a.z, (dx / d) * step, (dz / d) * step, 0.35);
              a.x = res.x;
              a.z = res.z;
            } else {
              a.x += (dx / d) * step;
              a.z += (dz / d) * step;
            }
            const tYaw = Math.atan2(-dx, -dz);
            let diff = tYaw - a.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            a.yaw += diff * Math.min(1, dt * 8);
            a.stepPhase += spd * dt * 4.5;
            moving = true;
          }
        } else if (dPlayer < 3.6 || a.exciteTimer > 0) {
          // Turn warmly to face nearby player
          if (dPlayer < 6.0 && dPlayer > 0.15) {
            const tYaw = Math.atan2(-(playerX - a.x), -(playerZ - a.z));
            let diff = tYaw - a.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            a.yaw += diff * Math.min(1, dt * 6);
          }
        } else if (a.pauseTimer > 0) {
          a.pauseTimer -= dt;
        } else {
          // Patrol calmly between A and B waypoints
          const tx = a.toB ? a.bx : a.ax;
          const tz = a.toB ? a.bz : a.az;
          const dx = tx - a.x;
          const dz = tz - a.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.45) {
            a.toB = !a.toB;
            a.pauseTimer = 1.6 + (a.idx % 3) * 0.9;
          } else {
            const spd = a.kind === 'dog' ? 1.35 : 0.95;
            a.x += (dx / dist) * spd * dt;
            a.z += (dz / dist) * spd * dt;
            const tYaw = Math.atan2(-dx, -dz);
            let diff = tYaw - a.yaw;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            a.yaw += diff * Math.min(1, dt * 6);
            a.stepPhase += spd * dt * 5.0;
            moving = true;
          }
        }

        const wagRate = a.exciteTimer > 0 ? 18 : a.kind === 'dog' ? 6 : 2.5;
        a.wagPhase += dt * wagRate;
      }

      const gy = terrain.sampleHeight(a.x, a.z);
      const hop = a.hopTimer > 0 ? Math.abs(Math.sin(a.hopTimer * Math.PI * 4)) * 0.16 : 0;
      const walkBob = moving ? Math.abs(Math.sin(a.stepPhase)) * 0.025 : 0;
      const yBase = gy + hop + walkBob;
      const sinY = Math.sin(a.yaw);
      const cosY = Math.cos(a.yaw);

      const pitchTilt = a.exciteTimer > 0 && a.hopTimer <= 0 && a.kind === 'dog' ? 0.12 : 0;

      if (a.kind === 'dog') {
        const k = a.kindIdx;
        pEul.set(pitchTilt, a.yaw, 0, 'YXZ');
        pQuat.setFromEuler(pEul);
        pPos.set(a.x, yBase, a.z);
        _m4.compose(pPos, pQuat, _scl);
        dogBody.setMatrixAt(k, _m4);

        // Tail wagging from rump (local z = +0.24, y = 0.43)
        const wagY = Math.sin(a.wagPhase) * (a.exciteTimer > 0 ? 0.65 : 0.25);
        pEul.set(0, a.yaw + wagY, 0, 'YXZ');
        pQuat.setFromEuler(pEul);
        pPos.set(a.x + sinY * 0.24, yBase + 0.43, a.z + cosY * 0.24);
        _m4.compose(pPos, pQuat, _scl);
        dogTail.setMatrixAt(k, _m4);

        // 4 legs: FL(-0.09, -0.17), FR(+0.09, -0.17), BL(-0.09, +0.18), BR(+0.09, +0.18)
        const sw = moving ? Math.sin(a.stepPhase) * 0.55 : 0;
        const legOffsets = [
          [-0.085, 0.31, -0.16, sw],
          [0.085, 0.31, -0.16, -sw],
          [-0.085, 0.31, 0.18, -sw],
          [0.085, 0.31, 0.18, sw],
        ];
        for (let l = 0; l < 4; l++) {
          const [lx, ly, lz, rx] = legOffsets[l];
          pEul.set(rx, a.yaw, 0, 'YXZ');
          pQuat.setFromEuler(pEul);
          pPos.set(a.x + cosY * lx + sinY * lz, yBase + ly, a.z - sinY * lx + cosY * lz);
          _m4.compose(pPos, pQuat, _scl);
          dogLegs.setMatrixAt(k * 4 + l, _m4);
        }
      } else {
        const k = a.kindIdx;
        pEul.set(0, a.yaw, 0, 'YXZ');
        pQuat.setFromEuler(pEul);
        pPos.set(a.x, yBase, a.z);
        _m4.compose(pPos, pQuat, _scl);
        catBody.setMatrixAt(k, _m4);

        const sway = Math.sin(a.wagPhase) * (a.exciteTimer > 0 ? 0.45 : 0.18);
        pEul.set(0, a.yaw + sway, 0, 'YXZ');
        pQuat.setFromEuler(pEul);
        pPos.set(a.x + sinY * 0.15, yBase + 0.26, a.z + cosY * 0.15);
        _m4.compose(pPos, pQuat, _scl);
        catTail.setMatrixAt(k, _m4);

        const sw = moving ? Math.sin(a.stepPhase) * 0.50 : 0;
        const legOffsets = [
          [-0.055, 0.19, -0.10, sw],
          [0.055, 0.19, -0.10, -sw],
          [-0.055, 0.19, 0.12, -sw],
          [0.055, 0.19, 0.12, sw],
        ];
        for (let l = 0; l < 4; l++) {
          const [lx, ly, lz, rx] = legOffsets[l];
          pEul.set(rx, a.yaw, 0, 'YXZ');
          pQuat.setFromEuler(pEul);
          pPos.set(a.x + cosY * lx + sinY * lz, yBase + ly, a.z - sinY * lx + cosY * lz);
          _m4.compose(pPos, pQuat, _scl);
          catLegs.setMatrixAt(k * 4 + l, _m4);
        }
      }
    }

    // Update floating heart / treat sparkles
    for (let i = 0; i < SPARKLE_COUNT; i++) {
      const s = sparkles[i];
      if (s.active && dt > 0) {
        s.life += dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.z += s.vz * dt;
        if (s.life >= s.maxLife) s.active = false;
      }
      if (s.active) {
        const t = s.life / s.maxLife;
        const sc = Math.max(0.01, (1 - t) * 1.15);
        pPos.set(s.x, s.y, s.z);
        pEul.set(s.life * 3, s.life * 4, 0, 'YXZ');
        pQuat.setFromEuler(pEul);
        _scl.set(sc, sc, sc);
        _m4.compose(pPos, pQuat, _scl);
        _scl.set(1, 1, 1);
      } else {
        pPos.set(0, -100, 0);
        pQuat.identity();
        _scl.set(0.001, 0.001, 0.001);
        _m4.compose(pPos, pQuat, _scl);
        _scl.set(1, 1, 1);
      }
      sparkleMesh.setMatrixAt(i, _m4);
    }

    dogBody.instanceMatrix.needsUpdate = true;
    dogTail.instanceMatrix.needsUpdate = true;
    dogLegs.instanceMatrix.needsUpdate = true;
    catBody.instanceMatrix.needsUpdate = true;
    catTail.instanceMatrix.needsUpdate = true;
    catLegs.instanceMatrix.needsUpdate = true;
    sparkleMesh.instanceMatrix.needsUpdate = true;
  }

  update(0);

  return {
    group,
    update,
    findNearestPet,
    petAnimal,
    giveTreat,
    getAnimals: () => animals.map((a) => ({ id: a.id, name: a.name, kind: a.kind, x: +a.x.toFixed(2), z: +a.z.toFixed(2), following: a.followTimer > 0 })),
    count: animals.length,
  };
}
