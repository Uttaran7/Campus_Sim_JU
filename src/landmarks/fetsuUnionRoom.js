import * as THREE from 'three';
import { createSimpleToonMaterial } from '../shaders/simpleToon.glsl.js';
import { createLocalBuilder, createBilingualSign } from './landmarkUtils.js';

const CREAM_WALL = '#f0e5ce';
const MAROON_TRIM = '#7d2f27';
const FLOOR_TILE = '#cfc7b5';
const SHUTTER_SAGE = '#8ea396';
const WOOD_DARK = '#5b3924';
const TT_BLUE = '#1d5b8c';

function addInteriorStudent(b, { u, v, yaw, seatY = 0, shirt, pants, skin, hair, raiseArm = false, paddle = false }) {
  const ca = Math.cos(yaw);
  const sa = Math.sin(yaw);
  const put = (lu, ly, lv, su, sy, sv, col, rx = 0, rz = 0) => {
    const wu = u + ca * lu + sa * lv;
    const wv = v - sa * lu + ca * lv;
    b.box(wu, seatY + ly, wv, su, sy, sv, col, yaw, rx, rz);
  };
  const putCyl = (lu, ly, lv, rt, rb, h, col, rx = 0, rz = 0) => {
    const wu = u + ca * lu + sa * lv;
    const wv = v - sa * lu + ca * lv;
    b.cyl(wu, seatY + ly, wv, rt, rb, h, 7, col, rx, yaw, rz);
  };

  if (seatY > 0.1) {
    // Seated posture on stool
    put(0, 0.07, 0, 0.28, 0.12, 0.20, pants);
    for (const sx of [-0.085, 0.085]) {
      putCyl(sx, 0.05, -0.17, 0.055, 0.048, 0.34, pants, Math.PI * 0.5);
      putCyl(sx, -0.14, -0.33, 0.045, 0.038, 0.36, pants);
    }
    put(0, 0.30, 0, 0.31, 0.40, 0.19, shirt);
    putCyl(-0.19, 0.26, -0.12, 0.04, 0.035, 0.32, shirt, 0.65, 0.1);
    putCyl(0.19, 0.26, -0.12, 0.04, 0.035, 0.32, shirt, 0.65, -0.1);
    putCyl(0, 0.60, -0.02, 0.105, 0.105, 0.20, skin);
    put(0, 0.69, 0.0, 0.22, 0.09, 0.22, hair);
  } else {
    // Standing posture
    for (const sx of [-0.085, 0.085]) {
      putCyl(sx, 0.38, 0, 0.058, 0.042, 0.76, pants);
      put(sx, 0.035, -0.03, 0.09, 0.07, 0.19, '#e6e0d2');
    }
    put(0, 0.99, 0, 0.33, 0.44, 0.20, shirt);
    putCyl(-0.20, 0.96, -0.04, 0.042, 0.035, 0.40, shirt, 0.22, 0.08);
    if (raiseArm) {
      putCyl(0.20, 1.06, -0.16, 0.042, 0.035, 0.38, shirt, 0.95, -0.12);
      if (paddle) {
        put(0.20, 1.13, -0.36, 0.15, 0.18, 0.025, '#9d2b24');
      }
    } else {
      putCyl(0.20, 0.96, -0.04, 0.042, 0.035, 0.40, shirt, 0.22, -0.08);
    }
    putCyl(0, 1.32, -0.01, 0.11, 0.11, 0.21, skin);
    put(0, 1.41, 0.01, 0.23, 0.09, 0.23, hair);
  }
}

/**
 * Walk-in FETSU Union Room beside Aurobindo Bhavan's west wing (-29.2, 92.2).
 * Houses an animated Table Tennis match, Carrom board circle, union hangout NPCs,
 * open 4.4m double doorway, perimeter wall collision rings, and mini-game anchors.
 */
export function buildFetsuUnionRoom({ terrain, sharedUniforms, toonMat = null }) {
  const mat = toonMat || createSimpleToonMaterial(sharedUniforms, { useEmissive: true });
  const cx = -29.2;
  const cz = 92.2;
  const angleRad = -0.3419; // Parallel to Aurobindo Bhavan (-19.59 deg)
  const baseY = terrain.sampleHeight(cx, cz);
  const b = createLocalBuilder(cx, cz, angleRad, baseY);

  // Room dimensions: u in [-5.3, +5.3] (10.6m), v in [-3.5, +3.1] (6.6m, center v = -0.2)
  // 1. Terrazzo floor & front entry threshold apron
  b.box(0, 0.03, -0.2, 10.7, 0.06, 6.7, FLOOR_TILE);
  b.box(0, 0.02, -3.9, 5.2, 0.04, 1.1, '#bdb3a0');

  // 2. Perimeter cream walls with maroon lower dado trim + 4.4m open front doorway (u in [-2.2, +2.2])
  // Back wall (v = +3.1)
  b.box(0, 1.92, 3.1, 10.6, 3.84, 0.30, CREAM_WALL);
  b.box(0, 0.48, 3.1, 10.7, 0.96, 0.34, MAROON_TRIM);
  // Left & Right walls (u = -5.3, +5.3)
  for (const su of [-5.3, 5.3]) {
    b.box(su, 1.92, -0.2, 0.30, 3.84, 6.6, CREAM_WALL);
    b.box(su, 0.48, -0.2, 0.34, 0.96, 6.7, MAROON_TRIM);
    // Shuttered windows on side walls
    for (const wv of [-1.5, 1.2]) {
      b.box(su, 2.05, wv, 0.36, 1.35, 1.45, SHUTTER_SAGE, 0, 0, 0, 0.35);
      b.box(su, 2.82, wv, 0.44, 0.14, 1.65, MAROON_TRIM);
    }
  }
  // Front wall segments leaving open double doorway u in [-2.2, +2.2] at v = -3.5
  for (const fu of [-3.75, 3.75]) {
    b.box(fu, 1.92, -3.5, 3.1, 3.84, 0.30, CREAM_WALL);
    b.box(fu, 0.48, -3.5, 3.2, 0.96, 0.34, MAROON_TRIM);
    b.box(fu, 2.05, -3.5, 1.35, 1.35, 0.36, SHUTTER_SAGE, 0, 0, 0, 0.35);
  }
  // Doorway overhead lintel & open maroon door leaves pinned cleanly inward against jambs
  b.box(0, 3.48, -3.5, 4.4, 0.72, 0.30, CREAM_WALL);
  b.box(-2.22, 1.56, -3.05, 0.10, 3.05, 0.85, WOOD_DARK);
  b.box(2.22, 1.56, -3.05, 0.10, 3.05, 0.85, WOOD_DARK);

  // 3. Roof slab, overhanging maroon chajja cornice & interior glowing tube lights
  b.box(0, 3.96, -0.2, 11.2, 0.24, 7.2, '#692620');
  b.box(0, 4.14, -0.2, 11.4, 0.16, 7.4, CREAM_WALL);
  for (const lu of [-2.8, 2.8]) {
    b.box(lu, 3.78, -0.2, 1.6, 0.08, 0.18, '#fff7dc', 0, 0, 0, 1.35);
  }

  // 4. Back wall FETSU Union posters, red flag banner & wooden noticeboard
  b.box(0, 2.05, 2.91, 2.6, 1.35, 0.06, '#5c3c24');
  b.box(0, 2.05, 2.88, 2.35, 1.12, 0.04, '#f3ebd8');
  b.box(-0.55, 2.15, 2.86, 0.72, 0.52, 0.02, '#a82c24');
  b.box(0.45, 2.00, 2.86, 0.82, 0.62, 0.02, '#d88b2e');
  b.box(-3.6, 2.1, 2.91, 1.3, 1.1, 0.05, '#a82c24');
  b.box(3.6, 2.1, 2.91, 1.3, 1.1, 0.05, '#254a6e');

  // 5. Table Tennis Table (West zone, local u = -2.8, v = +0.2)
  const ttU = -2.8;
  const ttV = 0.2;
  b.box(ttU, 0.76, ttV, 2.74, 0.07, 1.52, TT_BLUE);
  b.box(ttU, 0.80, ttV, 2.70, 0.01, 1.48, '#f5f4ef'); // white border trim underneath slightly thinner
  b.box(ttU, 0.802, ttV, 2.62, 0.014, 1.40, TT_BLUE);
  b.box(ttU, 0.81, ttV, 2.70, 0.01, 0.03, '#f5f4ef'); // center line
  b.box(ttU, 0.88, ttV, 0.03, 0.16, 1.58, '#edf2f5'); // center net
  for (const lx of [-1.05, 1.05]) {
    for (const lz of [-0.55, 0.55]) {
      b.cyl(ttU + lx, 0.37, ttV + lz, 0.04, 0.04, 0.74, 6, '#2e3338');
    }
  }

  // 2 Table Tennis Player NPCs standing at opposite ends (West -4.45 & East -1.15)
  addInteriorStudent(b, {
    u: ttU - 1.65,
    v: ttV,
    yaw: -Math.PI * 0.5,
    shirt: '#b83c2c',
    pants: '#242b36',
    skin: '#c48a5b',
    hair: '#1a1513',
    raiseArm: true,
    paddle: true,
  });
  addInteriorStudent(b, {
    u: ttU + 1.65,
    v: ttV,
    yaw: Math.PI * 0.5,
    shirt: '#2a5f82',
    pants: '#2a2a2c',
    skin: '#ad7148',
    hair: '#1c1816',
    raiseArm: true,
    paddle: true,
  });

  // 6. Carrom Table & Board (East zone, local u = +2.8, v = +0.3)
  const cU = 2.8;
  const cV = 0.3;
  b.box(cU, 0.66, cV, 0.96, 0.07, 0.96, WOOD_DARK);
  for (const lx of [-0.38, 0.38]) {
    for (const lz of [-0.38, 0.38]) {
      b.cyl(cU + lx, 0.32, cV + lz, 0.04, 0.04, 0.64, 6, WOOD_DARK);
    }
  }
  // Carrom outer hardwood frame + birch playing surface + corner pockets + coins
  b.box(cU, 0.73, cV, 0.88, 0.06, 0.88, '#3b2416');
  b.box(cU, 0.75, cV, 0.76, 0.03, 0.76, '#ebd7b0');
  for (const px of [-0.33, 0.33]) {
    for (const pz of [-0.33, 0.33]) {
      b.cyl(cU + px, 0.768, cV + pz, 0.035, 0.035, 0.015, 8, '#191817');
    }
  }
  b.cyl(cU, 0.772, cV, 0.022, 0.022, 0.016, 8, '#b82522'); // red queen
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    b.cyl(cU + Math.cos(a) * 0.048, 0.772, cV + Math.sin(a) * 0.048, 0.02, 0.02, 0.014, 7, i % 2 === 0 ? '#f3ebd8' : '#242220');
  }

  // 3 Stools + Seated Carrom NPCs on East/North/South (leaving West/front open for player!)
  const carromSeats = [
    { du: 0.76, dv: 0, yaw: Math.PI * 0.5, shirt: '#496e46', skin: '#ba8154' },
    { du: 0, dv: 0.76, yaw: 0, shirt: '#c98e2b', skin: '#cf976b' },
    { du: 0, dv: -0.76, yaw: Math.PI, shirt: '#7d3958', skin: '#a36841' },
  ];
  for (const st of carromSeats) {
    b.cyl(cU + st.du, 0.22, cV + st.dv, 0.18, 0.18, 0.44, 8, '#6e452a');
    addInteriorStudent(b, {
      u: cU + st.du,
      v: cV + st.dv,
      yaw: st.yaw,
      seatY: 0.44,
      shirt: st.shirt,
      pants: '#28313d',
      skin: st.skin,
      hair: '#1a1615',
    });
  }

  // 7. Two Union Hangout NPCs chatting by the back noticeboard
  addInteriorStudent(b, { u: -0.45, v: 2.15, yaw: -1.25, shirt: '#ebe2cf', pants: '#2c3440', skin: '#be8358', hair: '#181412' });
  addInteriorStudent(b, { u: 0.55, v: 2.10, yaw: 1.45, shirt: '#a83328', pants: '#23272c', skin: '#a86d44', hair: '#1d1815' });

  const group = new THREE.Group();
  group.name = 'Landmark_FETSU_Union_Room';

  const hallMesh = new THREE.Mesh(b.finalizeGeometry(), mat);
  hallMesh.castShadow = true;
  hallMesh.receiveShadow = true;
  hallMesh.name = 'FetsuUnionRoomMesh';
  group.add(hallMesh);

  // Bilingual sign mounted above front entrance (-v)
  group.add(
    createBilingualSign({
      bengali: 'ফেটসু ইউনিয়ন রুম',
      english: 'FETSU UNION ROOM · TT & CARROM',
      width: 4.8,
      height: 0.96,
      cx,
      cy: baseY,
      cz,
      angleRad,
      u: 0,
      y: 3.56,
      v: -3.98,
      flipSign: true,
      sharedUniforms,
    })
  );

  // Dynamic Ping-Pong ball arcing gently over the TT net + 2 spinning ceiling fans
  const ballMesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.032, 8, 6),
    new THREE.MeshBasicMaterial({ color: '#ffffff' })
  );
  ballMesh.name = 'FetsuTTBall';
  group.add(ballMesh);

  const fanRotors = [];
  const fanGeo = new THREE.BoxGeometry(1.15, 0.025, 0.14);
  const fanGeoB = new THREE.BoxGeometry(0.14, 0.025, 1.15);
  const fanMat = new THREE.MeshBasicMaterial({ color: '#c4b89f' });
  for (const fu of [-2.8, 2.8]) {
    const [wx, wz] = b.localToWorld(fu, -0.2);
    const pivot = new THREE.Group();
    pivot.position.set(wx, baseY + 3.62, wz);
    pivot.add(new THREE.Mesh(fanGeo, fanMat), new THREE.Mesh(fanGeoB, fanMat));
    group.add(pivot);
    fanRotors.push(pivot);
  }

  // Build world-space perimeter wall polygons leaving the 4.4m front doorway open
  const makeWallPoly = (u0, v0, u1, v1) => ({
    outer: [
      b.localToWorld(u0, v0),
      b.localToWorld(u1, v0),
      b.localToWorld(u1, v1),
      b.localToWorld(u0, v1),
    ],
  });
  const wallPolygons = [
    makeWallPoly(-5.45, -3.66, -5.12, 3.26), // Left wall
    makeWallPoly(5.12, -3.66, 5.45, 3.26),  // Right wall
    makeWallPoly(-5.45, 2.94, 5.45, 3.26),  // Back wall
    makeWallPoly(-5.45, -3.66, -2.20, -3.34), // Front-left wall
    makeWallPoly(2.20, -3.66, 5.45, -3.34),   // Front-right wall
  ];

  const [ttX, ttZ] = b.localToWorld(ttU, ttV);
  const [carX, carZ] = b.localToWorld(cU, cV);
  const [doorX, doorZ] = b.localToWorld(0, -3.5);

  let animTime = 0;
  function update(dt) {
    animTime += dt;
    // Ping-pong rally back & forth across local U
    const phase = animTime * 3.1;
    const bu = ttU + Math.sin(phase) * 1.25;
    const bv = ttV + Math.sin(phase * 0.57) * 0.42;
    const by = baseY + 0.84 + Math.abs(Math.cos(phase)) * 0.28;
    const [bx, bz] = b.localToWorld(bu, bv);
    ballMesh.position.set(bx, by, bz);

    for (let i = 0; i < fanRotors.length; i++) {
      fanRotors[i].rotation.y = animTime * (6.2 + i * 0.8);
    }
  }
  update(0);

  return {
    group,
    wallPolygons,
    ttPos: { x: ttX, z: ttZ },
    carromPos: { x: carX, z: carZ },
    doorPos: { x: doorX, z: doorZ },
    roomCenter: { x: cx, z: cz },
    npcCount: 7,
    update,
  };
}
