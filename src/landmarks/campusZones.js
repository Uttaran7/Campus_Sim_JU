import * as THREE from 'three';
import { createSimpleToonMaterial } from '../shaders/simpleToon.glsl.js';
import { createLocalBuilder, createBilingualSign } from './landmarkUtils.js';

/**
 * Builds 3 iconic open-air zone landmarks in 1 merged mesh + 3 bilingual signs (4 draw calls):
 * 1. Jheel Par: Lakeside ghat steps, timber pergola shelter, bollard lights & floating lily pads
 * 2. Main Playground: West spectator pavilion with scoreboard, 4 corner stadium floodlights & corner flags
 * 3. Green Zone: Rustic brick entrance arch with hanging lanterns, JU political mural wall & Cha-er Dokan tea stall
 */
export function buildCampusZones({ terrain, sharedUniforms, toonMat = null }) {
  const mat = toonMat || createSimpleToonMaterial(sharedUniforms, { useEmissive: true });
  const b = createLocalBuilder(0, 0, 0, 0);

  // =========================================================================
  // 1. JHEEL PAR (lakefront viewing deck & pergola at verified bank (30.6, -159.5))
  // =========================================================================
  const jx = 30.6;
  const jz = -159.5;
  const jy = terrain.sampleHeight(jx, jz);
  const jYaw = -Math.PI * 0.44;
  const jSub = createLocalBuilder(jx, jz, -jYaw, jy);

  // Raised brick promenade deck & 4 stone ghat steps sloping down to water
  jSub.box(0, 0.18, 0.2, 8.6, 0.40, 4.4, '#c4b8a0');
  jSub.box(0, 0.39, 0.2, 8.8, 0.08, 4.6, '#873529');
  for (let s = 0; s < 4; s++) {
    jSub.box(0, 0.14 - s * 0.14, -2.2 - s * 0.72, 7.6, 0.26, 0.78, s % 2 === 0 ? '#b7ab93' : '#a99e87');
  }

  // Timber lakeside pergola canopy on 4 cream pillars
  for (const px of [-3.4, 3.4]) {
    for (const pz of [-1.2, 1.4]) {
      jSub.cyl(px, 1.75, pz, 0.14, 0.17, 2.8, 8, '#efe5d2');
    }
  }
  jSub.box(0, 3.22, 0.1, 7.8, 0.16, 3.6, '#7c4c2f');
  for (let lx = -3.2; lx <= 3.2; lx += 0.9) {
    jSub.box(lx, 3.36, 0.1, 0.16, 0.14, 4.1, '#98633e');
  }
  // Glowing lakeside promenade bollards along shoreline
  for (const bx of [-6.0, -3.6, 3.6, 6.0]) {
    jSub.cyl(bx, 0.62, -1.6, 0.08, 0.10, 0.85, 7, '#343c40');
    jSub.cyl(bx, 1.08, -1.6, 0.09, 0.09, 0.22, 7, '#ffe196', 0, 0, 0, 1.25);
  }
  // Subtle green lily pads floating cleanly on Jheel water
  const waterY = jy + 0.02;
  const lilySpots = [
    [48, -174], [52, -166], [49, -158], [58, -152], [54, -142],
    [62, -160], [66, -135], [58, -124], [70, -118], [64, -148],
  ];
  for (const [lx, lz] of lilySpots) {
    b.cyl(lx, waterY, lz, 0.55, 0.55, 0.04, 8, '#3f7c3c');
    b.cyl(lx + 0.15, waterY + 0.04, lz - 0.1, 0.09, 0.11, 0.07, 6, '#e893a5');
  }

  // Rebuild Jheel geometry directly into `b` via local-to-world helpers so everything stays in 1 single draw call!
  const addJheelBox = (lu, ly, lv, su, sy, sv, col, em = 0) => {
    const [wx, wz] = jSub.localToWorld(lu, lv);
    b.addWorldBox(wx, jy + ly, wz, su, sy, sv, jYaw, col, em);
  };
  addJheelBox(0, 0.18, 0.2, 8.6, 0.40, 4.4, '#c4b8a0');
  addJheelBox(0, 0.39, 0.2, 8.8, 0.08, 4.6, '#873529');
  for (let s = 0; s < 4; s++) {
    addJheelBox(0, 0.14 - s * 0.14, -2.2 - s * 0.72, 7.6, 0.26, 0.78, s % 2 === 0 ? '#b7ab93' : '#a99e87');
  }
  for (const px of [-3.4, 3.4]) {
    for (const pz of [-1.2, 1.4]) {
      addJheelBox(px, 1.75, pz, 0.26, 2.8, 0.26, '#efe5d2');
    }
  }
  addJheelBox(0, 3.22, 0.1, 7.8, 0.18, 3.6, '#7c4c2f');
  for (let lx = -3.2; lx <= 3.2; lx += 0.9) {
    addJheelBox(lx, 3.36, 0.1, 0.16, 0.14, 4.1, '#98633e');
  }
  for (const bx of [-6.0, -3.6, 3.6, 6.0]) {
    addJheelBox(bx, 0.62, -1.6, 0.18, 0.85, 0.18, '#343c40');
    addJheelBox(bx, 1.08, -1.6, 0.20, 0.24, 0.20, '#ffe196', 1.25);
  }

  // =========================================================================
  // 2. MAIN PLAYGROUND (West spectator pavilion + 4 stadium floodlights + corner flags)
  // =========================================================================
  const pgY = terrain.sampleHeight(-62.0, -18.0);
  // West spectator pavilion at (-62.0, -18.0) facing East (+X) onto the pitch
  b.box(-62.0, pgY + 0.35, -18.0, 4.8, 0.70, 11.4, '#cfc4ae');
  b.box(-59.3, pgY + 0.18, -18.0, 0.9, 0.36, 10.6, '#b8ad98');
  b.box(-62.0, pgY + 4.35, -18.0, 5.4, 0.36, 12.0, '#893629', 0, 0, -0.10);
  b.box(-62.0, pgY + 4.55, -18.0, 5.6, 0.14, 12.2, '#f1e5ce', 0, 0, -0.10);
  for (const pz of [-22.8, -18.0, -13.2]) {
    b.cyl(-59.9, pgY + 2.4, pz, 0.16, 0.18, 3.8, 8, '#efe5d2');
    b.cyl(-64.0, pgY + 2.5, pz, 0.18, 0.20, 4.0, 8, '#efe5d2');
  }
  // Pavilion back wall & vintage wooden scoreboard header
  b.box(-64.2, pgY + 2.3, -18.0, 0.32, 3.6, 11.0, '#e5dac3');
  b.box(-59.6, pgY + 4.8, -18.0, 0.25, 1.2, 4.8, '#1d3228');

  // 4 stadium corner floodlight towers + glowing heads
  for (const [fx, fz] of [[-46, -59], [46, -59], [-46, 59], [46, 59]]) {
    const fy = terrain.sampleHeight(fx, fz);
    b.cyl(fx, fy + 8.0, fz, 0.18, 0.32, 16.0, 8, '#3b4248');
    const lookYaw = Math.atan2(-fx, -fz);
    b.addWorldBox(fx, fy + 16.0, fz, 2.4, 0.95, 0.55, lookYaw, '#2c3136');
    b.addWorldBox(fx - Math.sin(lookYaw) * 0.28, fy + 16.0, fz - Math.cos(lookYaw) * 0.28, 2.1, 0.72, 0.16, lookYaw, '#fff0c4', 1.35);
  }
  // 4 red corner flags at pitch corners
  for (const [cx, cz] of [[-44, -56], [44, -56], [-44, 56], [44, 56]]) {
    const fy = terrain.sampleHeight(cx, cz);
    b.cyl(cx, fy + 0.75, cz, 0.03, 0.03, 1.5, 6, '#f4f2ea');
    b.box(cx + 0.16, fy + 1.38, cz, 0.32, 0.22, 0.04, '#b8312a');
  }

  // =========================================================================
  // 3. GREEN ZONE (Entrance arch + JU mural wall + Cha-er Dokan tea stall)
  // =========================================================================
  // Arch at verified trunk-clear entrance (-132.0, -96.5) facing East-South-East
  const ax = -132.0;
  const az = -96.5;
  const ay = terrain.sampleHeight(ax, az);
  const aYaw = 1.28;
  const addArch = (lu, ly, lv, su, sy, sv, col, em = 0) => {
    const ca = Math.cos(aYaw);
    const sa = Math.sin(aYaw);
    const wx = ax + ca * lu + sa * lv;
    const wz = az - sa * lu + ca * lv;
    b.addWorldBox(wx, ay + ly, wz, su, sy, sv, aYaw, col, em);
  };
  for (const su of [-2.4, 2.4]) {
    addArch(su, 0.35, 0, 0.95, 0.7, 0.95, '#89372a');
    addArch(su, 1.85, 0, 0.62, 2.8, 0.62, '#b9824f');
    // Hanging warm lantern
    addArch(su * 0.82, 2.95, 0, 0.22, 0.28, 0.22, '#ffdc86', 1.25);
  }
  addArch(0, 3.45, 0, 5.8, 0.42, 0.72, '#7d4d2c');
  addArch(0, 3.72, 0, 6.2, 0.22, 0.92, '#89372a');

  // Campus Wall-Graffiti & Political Mural Wall at trunk-clear (-141.0, -100.5)
  const mx = -141.0;
  const mz = -100.5;
  const my = terrain.sampleHeight(mx, mz);
  b.addWorldBox(mx, my + 1.35, mz, 5.4, 2.5, 0.42, 0.55, '#ece2cd');
  b.addWorldBox(mx, my + 2.66, mz, 5.6, 0.22, 0.54, 0.55, '#89372a');
  // Stylized red/ochre/charcoal mural panels on front & back of wall
  for (const off of [-1.6, 0.0, 1.6]) {
    const c55 = Math.cos(0.55);
    const s55 = Math.sin(0.55);
    b.addWorldBox(mx + c55 * off + s55 * 0.24, my + 1.45, mz - s55 * off + c55 * 0.24, 1.2, 1.4, 0.05, 0.55, off < 0 ? '#a83328' : off > 0 ? '#d28b2c' : '#2c2927');
    b.addWorldBox(mx + c55 * off - s55 * 0.24, my + 1.45, mz - s55 * off - c55 * 0.24, 1.2, 1.4, 0.05, 0.55, off < 0 ? '#d28b2c' : off > 0 ? '#a83328' : '#2c2927');
  }

  // Cha-er Dokan (campus tea stall) at (-136.0, -94.0)
  const tx = -136.0;
  const tz = -94.0;
  const ty = terrain.sampleHeight(tx, tz);
  b.box(tx, ty + 0.52, tz, 2.6, 1.04, 1.6, '#7a4b2c');
  b.box(tx, ty + 1.06, tz, 2.8, 0.08, 1.8, '#c89b65');
  for (const [ox, oz] of [[-1.15, -0.65], [1.15, -0.65], [-1.15, 0.65], [1.15, 0.65]]) {
    b.cyl(tx + ox, ty + 1.4, tz + oz, 0.06, 0.07, 2.6, 6, '#966540');
  }
  b.box(tx, ty + 2.75, tz, 3.2, 0.14, 2.4, '#6b757d', 0, 0.14);
  // Metal tea kettle & clay bhar stack on counter
  b.cyl(tx - 0.5, ty + 1.22, tz + 0.2, 0.14, 0.16, 0.28, 8, '#c5cbd0');
  for (const bx of [0.35, 0.52, 0.68]) {
    b.cyl(tx + bx, ty + 1.18, tz + 0.2, 0.055, 0.04, 0.14, 7, '#b86239');
  }

  const group = new THREE.Group();
  group.name = 'Landmark_CampusZones';

  const mesh = new THREE.Mesh(b.finalizeGeometry(), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'CampusZonesMesh';
  group.add(mesh);

  // Bilingual Signs for Jheel Par, Main Playground Pavilion & Green Zone Arch
  group.add(
    createBilingualSign({
      bengali: 'ঝিল পাড়',
      english: 'JHEEL PAR',
      width: 3.8,
      height: 0.92,
      cx: jx,
      cy: jy,
      cz: jz,
      angleRad: -jYaw,
      u: 0,
      y: 3.72,
      v: 1.98,
      flipSign: false,
      sharedUniforms,
    })
  );

  group.add(
    createBilingualSign({
      bengali: 'মূল ক্রীড়াঙ্গন',
      english: 'MAIN PLAYGROUND',
      width: 4.8,
      height: 0.95,
      cx: -59.35,
      cy: pgY,
      cz: -18.0,
      angleRad: -Math.PI * 0.5,
      u: 0,
      y: 4.8,
      v: 0,
      sharedUniforms,
    })
  );

  group.add(
    createBilingualSign({
      bengali: 'গ্রিন জোন',
      english: 'GREEN ZONE · ADDA',
      width: 4.0,
      height: 0.82,
      cx: ax,
      cy: ay,
      cz: az,
      angleRad: -aYaw,
      u: 0,
      y: 3.28,
      v: 0.45,
      sharedUniforms,
    })
  );

  return { group };
}
