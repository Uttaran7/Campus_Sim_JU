import * as THREE from 'three';
import { createSimpleToonMaterial } from '../shaders/simpleToon.glsl.js';

function appendGeo(buf, g, tx, ty, tz, rx, ry, rz, colorHex) {
  const e = new THREE.Euler(rx, ry, rz);
  const m = new THREE.Matrix4().makeRotationFromEuler(e).setPosition(tx, ty, tz);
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
  }
  if (idx) {
    for (let i = 0; i < idx.length; i++) buf.idx.push(base + idx[i]);
  } else {
    for (let i = 0; i < count; i++) buf.idx.push(base + i);
  }
  g.dispose();
}

function buildBufGeo(buf) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(buf.col, 3));
  geo.setIndex(buf.idx);
  geo.computeBoundingSphere();
  return geo;
}

function createUpperTemplate(jerseyHex, shortsHex, skinHex, hairHex) {
  const buf = { pos: [], norm: [], col: [], idx: [] };
  // Torso (jersey) + collar + shorts pelvis
  appendGeo(buf, new THREE.BoxGeometry(0.30, 0.14, 0.18), 0, 0.78, 0, 0, 0, 0, shortsHex);
  appendGeo(buf, new THREE.BoxGeometry(0.32, 0.44, 0.20), 0, 1.07, 0, 0, 0, 0, jerseyHex);
  // Head + hair facing -Z
  appendGeo(buf, new THREE.SphereGeometry(0.115, 8, 6), 0, 1.41, 0, 0, 0, 0, skinHex);
  appendGeo(buf, new THREE.SphereGeometry(0.122, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.6), 0, 1.425, 0.01, 0, 0, 0, hairHex);
  // Arms slightly bent at sides
  appendGeo(buf, new THREE.CylinderGeometry(0.042, 0.036, 0.42, 6), -0.21, 1.04, -0.04, -0.25, 0, 0.10, skinHex);
  appendGeo(buf, new THREE.CylinderGeometry(0.042, 0.036, 0.42, 6), 0.21, 1.04, -0.04, -0.25, 0, -0.10, skinHex);
  return buildBufGeo(buf);
}

function createLegTemplate(shortsHex, skinHex, sockHex) {
  const buf = { pos: [], norm: [], col: [], idx: [] };
  // Relative to hip pivot at y=0
  appendGeo(buf, new THREE.CylinderGeometry(0.062, 0.052, 0.28, 6), 0, -0.14, 0, 0, 0, 0, shortsHex);
  appendGeo(buf, new THREE.CylinderGeometry(0.048, 0.042, 0.26, 6), 0, -0.40, 0, 0, 0, 0, skinHex);
  appendGeo(buf, new THREE.CylinderGeometry(0.044, 0.040, 0.16, 6), 0, -0.58, 0, 0, 0, 0, sockHex);
  appendGeo(buf, new THREE.BoxGeometry(0.09, 0.07, 0.19), 0, -0.68, -0.03, 0, 0, 0, '#1f2124');
  return buildBufGeo(buf);
}

/**
 * Spectator-only 5v5 pickup football match on Main Playground (x in [-38, 38], z in [-52, 52]).
 */
export function createFootballMatch({ sharedUniforms, terrain }) {
  const mat = createSimpleToonMaterial(sharedUniforms, { useEmissive: false });
  const group = new THREE.Group();
  group.name = 'MainPlaygroundFootball';

  const pitchY = terrain.sampleHeight(0, 0);

  // Shared geometries across all 10 players (2 team jersey variants + 2 leg templates)
  const crimsonUpperGeo = createUpperTemplate('#b8312a', '#21262e', '#b97e53', '#191514');
  const blueUpperGeo = createUpperTemplate('#28669c', '#f0ede5', '#c58b5e', '#1e1815');
  const gkUpperGeo = createUpperTemplate('#d49828', '#1d2228', '#b87a4e', '#1a1514');
  const crimsonLegGeo = createLegTemplate('#21262e', '#b97e53', '#b8312a');
  const blueLegGeo = createLegTemplate('#f0ede5', '#c58b5e', '#28669c');

  // Checkered low-poly football
  const ballBuf = { pos: [], norm: [], col: [], idx: [] };
  appendGeo(ballBuf, new THREE.IcosahedronGeometry(0.16, 1), 0, 0, 0, 0, 0, 0, '#f4f1e8');
  // Paint a couple patches dark using index triangles
  const colArr = ballBuf.col;
  for (let i = 0; i < colArr.length / 3; i += 4) {
    colArr[i * 3] = 0.14;
    colArr[i * 3 + 1] = 0.15;
    colArr[i * 3 + 2] = 0.17;
  }
  const ballGeo = buildBufGeo(ballBuf);
  const ballMesh = new THREE.Mesh(ballGeo, mat);
  ballMesh.castShadow = true;
  ballMesh.name = 'FootballBall';
  group.add(ballMesh);

  // 10 players: 0..4 team A (Crimson attacking -Z), 5..9 team B (Sky Blue attacking +Z)
  const HOME_FORM = [
    { team: 0, role: 'gk', hx: 0, hz: 50 },
    { team: 0, role: 'def', hx: -13, hz: 24 },
    { team: 0, role: 'def', hx: 13, hz: 24 },
    { team: 0, role: 'fwd', hx: -11, hz: -6 },
    { team: 0, role: 'fwd', hx: 11, hz: -12 },
    { team: 1, role: 'gk', hx: 0, hz: -50 },
    { team: 1, role: 'def', hx: -13, hz: -24 },
    { team: 1, role: 'def', hx: 13, hz: -24 },
    { team: 1, role: 'fwd', hx: -11, hz: 12 },
    { team: 1, role: 'fwd', hx: 11, hz: 6 },
  ];

  const players = [];
  for (let i = 0; i < HOME_FORM.length; i++) {
    const f = HOME_FORM[i];
    const root = new THREE.Group();
    const uGeo = f.role === 'gk' ? gkUpperGeo : f.team === 0 ? crimsonUpperGeo : blueUpperGeo;
    const lGeo = f.team === 0 ? crimsonLegGeo : blueLegGeo;

    const upper = new THREE.Mesh(uGeo, mat);
    upper.castShadow = true;
    root.add(upper);

    const leftLeg = new THREE.Mesh(lGeo, mat);
    leftLeg.position.set(-0.085, 0.72, 0);
    leftLeg.castShadow = true;
    root.add(leftLeg);

    const rightLeg = new THREE.Mesh(lGeo, mat);
    rightLeg.position.set(0.085, 0.72, 0);
    rightLeg.castShadow = true;
    root.add(rightLeg);

    root.position.set(f.hx, pitchY, f.hz);
    group.add(root);

    players.push({
      ...f,
      idx: i,
      x: f.hx,
      z: f.hz,
      vx: 0,
      vz: 0,
      yaw: f.team === 0 ? 0 : Math.PI,
      stride: i * 1.1,
      kickTimer: 0,
      root,
      upper,
      leftLeg,
      rightLeg,
    });
  }

  const ball = {
    x: 0,
    y: 0.16,
    z: 0,
    vx: 1.5,
    vy: 0,
    vz: -3.2,
    carrier: -1,
    dribbleTime: 0,
    pickupCooldown: 0,
  };

  let matchPhase = 'play';
  let phaseTimer = 0;
  let celebrateTeam = -1;
  let prng = 1337;
  function rand() {
    prng = (prng * 1664525 + 1013904223) >>> 0;
    return prng / 4294967296;
  }

  function resetKickoff() {
    ball.x = 0;
    ball.y = 0.16;
    ball.z = 0;
    ball.vx = (rand() - 0.5) * 4;
    ball.vy = 0;
    ball.vz = (rand() > 0.5 ? 1 : -1) * 4.5;
    ball.carrier = -1;
    ball.dribbleTime = 0;
    ball.pickupCooldown = 0.35;
    for (const p of players) {
      p.x = p.hx;
      p.z = p.hz;
    }
    matchPhase = 'play';
    phaseTimer = 0;
    celebrateTeam = -1;
  }

  function update(dt) {
    if (dt <= 0) return;

    if (matchPhase === 'celebrate') {
      phaseTimer += dt;
      for (const p of players) {
        if (p.team === celebrateTeam) {
          p.stride += dt * 14;
          p.root.position.y = pitchY + Math.abs(Math.sin(p.stride)) * 0.28;
          p.leftLeg.rotation.x = Math.sin(p.stride) * 0.45;
          p.rightLeg.rotation.x = -Math.sin(p.stride) * 0.45;
        }
      }
      if (phaseTimer > 2.2) {
        resetKickoff();
      }
      ballMesh.position.set(ball.x, pitchY + ball.y, ball.z);
      return;
    }

    // Ball physics
    if (ball.pickupCooldown > 0) ball.pickupCooldown -= dt;

    if (ball.carrier >= 0) {
      const c = players[ball.carrier];
      const goalZ = c.team === 0 ? -55.0 : 55.0;
      const dxGoal = (c.team === 0 ? 0 : 0) - c.x;
      const dzGoal = goalZ - c.z;
      const distGoal = Math.hypot(dxGoal, dzGoal);

      ball.dribbleTime += dt;
      ball.x = c.x - Math.sin(c.yaw) * 0.42;
      ball.z = c.z - Math.cos(c.yaw) * 0.42;
      ball.y = 0.16;

      // Decide pass or shot
      if (distGoal < 24 && ball.dribbleTime > 0.45) {
        // Shoot toward corner of net
        const aimX = (rand() - 0.5) * 5.6;
        const dx = aimX - ball.x;
        const dz = goalZ - ball.z;
        const d = Math.hypot(dx, dz) || 1;
        const spd = 17.5 + rand() * 3.5;
        ball.vx = (dx / d) * spd;
        ball.vz = (dz / d) * spd;
        ball.vy = 2.4 + rand() * 1.4;
        c.kickTimer = 0.28;
        ball.carrier = -1;
        ball.pickupCooldown = 0.42;
      } else if (ball.dribbleTime > 1.2 + rand() * 0.8) {
        // Pass to open teammate ahead or across
        let bestMate = -1;
        let bestScore = -1e9;
        for (const m of players) {
          if (m.team !== c.team || m.idx === c.idx || m.role === 'gk') continue;
          const forwardGain = c.team === 0 ? c.z - m.z : m.z - c.z;
          const distM = Math.hypot(m.x - c.x, m.z - c.z);
          const score = forwardGain * 0.7 - Math.abs(distM - 16) * 0.5 + rand() * 8;
          if (score > bestScore) {
            bestScore = score;
            bestMate = m.idx;
          }
        }
        if (bestMate >= 0) {
          const m = players[bestMate];
          const dx = m.x - ball.x;
          const dz = m.z - ball.z;
          const d = Math.hypot(dx, dz) || 1;
          const spd = 12.5 + Math.min(5, d * 0.25);
          ball.vx = (dx / d) * spd;
          ball.vz = (dz / d) * spd;
          ball.vy = 1.6;
          c.kickTimer = 0.25;
          ball.carrier = -1;
          ball.pickupCooldown = 0.35;
        }
      }
    } else {
      ball.x += ball.vx * dt;
      ball.z += ball.vz * dt;
      ball.y += ball.vy * dt;
      if (ball.y > 0.16 || ball.vy > 0) {
        ball.vy -= 14.5 * dt;
        if (ball.y <= 0.16) {
          ball.y = 0.16;
          ball.vy = -ball.vy * 0.45;
          if (Math.abs(ball.vy) < 0.7) ball.vy = 0;
        }
      }
      const friction = Math.pow(0.45, dt);
      ball.vx *= friction;
      ball.vz *= friction;

      // Check goal scored (between posts x in [-3.4, 3.4])
      if (Math.abs(ball.z) > 55.2 && Math.abs(ball.x) < 3.45 && ball.y < 2.35) {
        celebrateTeam = ball.z < 0 ? 0 : 1;
        matchPhase = 'celebrate';
        phaseTimer = 0;
        ball.vx = 0;
        ball.vz = 0;
      } else {
        // Pitch bounds keep ball in play
        if (ball.x < -37) {
          ball.x = -37;
          ball.vx = Math.abs(ball.vx) * 0.75 + 1.5;
        } else if (ball.x > 37) {
          ball.x = 37;
          ball.vx = -Math.abs(ball.vx) * 0.75 - 1.5;
        }
        if (ball.z < -54.5) {
          ball.z = -54.5;
          ball.vz = Math.abs(ball.vz) * 0.75 + 2.0;
        } else if (ball.z > 54.5) {
          ball.z = 54.5;
          ball.vz = -Math.abs(ball.vz) * 0.75 - 2.0;
        }
      }
    }

    ballMesh.position.set(ball.x, pitchY + ball.y, ball.z);
    ballMesh.rotation.x += ball.vz * dt * 2.5;
    ballMesh.rotation.z -= ball.vx * dt * 2.5;

    // Pick closest chaser per team
    let chaser0 = -1;
    let bestD0 = 1e9;
    let chaser1 = -1;
    let bestD1 = 1e9;
    for (const p of players) {
      if (p.role === 'gk') continue;
      const d = Math.hypot(p.x - ball.x, p.z - ball.z);
      if (p.team === 0 && d < bestD0) {
        bestD0 = d;
        chaser0 = p.idx;
      }
      if (p.team === 1 && d < bestD1) {
        bestD1 = d;
        chaser1 = p.idx;
      }
    }

    // Update each player
    for (const p of players) {
      if (p.kickTimer > 0) p.kickTimer -= dt;

      let tx = p.hx;
      let tz = p.hz;
      let maxSpd = 4.2;

      if (p.role === 'gk') {
        tx = Math.max(-3.2, Math.min(3.2, ball.x * 0.55));
        tz = p.hz;
        maxSpd = 3.8;
        // GK clears nearby incoming ball
        if (ball.carrier === -1 && ball.pickupCooldown <= 0 && Math.hypot(p.x - ball.x, p.z - ball.z) < 1.35) {
          ball.vx = (rand() - 0.5) * 7;
          ball.vz = (p.team === 0 ? -1 : 1) * (14 + rand() * 4);
          ball.vy = 2.8;
          ball.pickupCooldown = 0.5;
          p.kickTimer = 0.25;
        }
      } else if (ball.carrier === p.idx) {
        const goalZ = p.team === 0 ? -52 : 52;
        const weave = Math.sin(p.stride * 0.25) * 4.0;
        tx = Math.max(-24, Math.min(24, p.x * 0.7 + weave));
        tz = goalZ;
        maxSpd = 5.4;
      } else if (p.idx === chaser0 || p.idx === chaser1) {
        tx = ball.x;
        tz = ball.z;
        maxSpd = 5.9;
        if (ball.carrier === -1 && ball.pickupCooldown <= 0 && Math.hypot(p.x - ball.x, p.z - ball.z) < 0.85) {
          ball.carrier = p.idx;
          ball.dribbleTime = 0;
        }
      } else {
        // Dynamic support positioning following ball Z
        tx = p.hx + ball.x * 0.28;
        tz = p.hz + ball.z * 0.35;
        tx = Math.max(-34, Math.min(34, tx));
        tz = Math.max(-46, Math.min(46, tz));
      }

      const dx = tx - p.x;
      const dz = tz - p.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 0.25) {
        const spd = Math.min(maxSpd, dist * 3.0);
        p.vx = (dx / dist) * spd;
        p.vz = (dz / dist) * spd;
        p.x += p.vx * dt;
        p.z += p.vz * dt;
        const targetYaw = Math.atan2(-p.vx, -p.vz);
        let diff = targetYaw - p.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.yaw += diff * Math.min(1, dt * 9);
        p.stride += spd * dt * 2.2;
      } else {
        p.vx = 0;
        p.vz = 0;
        const lookBallYaw = Math.atan2(-(ball.x - p.x), -(ball.z - p.z));
        let diff = lookBallYaw - p.yaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        p.yaw += diff * Math.min(1, dt * 6);
      }

      const moveMag = Math.hypot(p.vx, p.vz);
      p.root.position.set(p.x, pitchY + (moveMag > 0.4 ? Math.abs(Math.sin(p.stride)) * 0.04 : 0), p.z);
      p.root.rotation.y = p.yaw;
      if (p.kickTimer > 0) {
        p.rightLeg.rotation.x = 0.85;
        p.leftLeg.rotation.x = -0.35;
      } else if (moveMag > 0.4) {
        const sw = Math.sin(p.stride) * 0.72;
        p.leftLeg.rotation.x = sw;
        p.rightLeg.rotation.x = -sw;
      } else {
        p.leftLeg.rotation.x = 0;
        p.rightLeg.rotation.x = 0;
      }
    }
  }

  return { group, update };
}
