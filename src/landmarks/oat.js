import * as THREE from 'three';
import { createSimpleToonMaterial } from '../shaders/simpleToon.glsl.js';
import { createLocalBuilder, createBilingualSign } from './landmarkUtils.js';

/**
 * Open Air Theatre (oat) at (-104.8, -479.0):
 * 8-tier semicircular stepped concrete seating amphitheatre with radial stairs,
 * terracotta rim parapet, raised stage facing the audience, overhead acoustic canopy,
 * stage truss spotlights, and bilingual sign.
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
  // Center stage microphone stand + stool + leaning acoustic guitar silhouette
  b.cyl(0, 1.22, sv - 1.6, 0.20, 0.24, 0.06, 8, '#282c30');
  b.cyl(0, 1.88, sv - 1.6, 0.02, 0.02, 1.32, 6, '#363b40');
  b.box(0, 2.56, sv - 1.54, 0.08, 0.06, 0.14, '#1d2024', 0, -0.2);
  b.cyl(-1.4, 1.48, sv - 1.1, 0.22, 0.22, 0.56, 8, '#5a3a26');
  b.box(-1.05, 1.56, sv - 1.15, 0.34, 0.44, 0.12, '#b86c32', -0.25, -0.18, 0.15);
  b.box(-1.05, 2.06, sv - 1.15, 0.07, 0.58, 0.05, '#3b2416', -0.25, -0.18, 0.15);

  // Solid backing plaque behind stage canopy signboard so back isn't mirrored
  b.box(0, 7.52, sv - 4.32, 6.4, 1.30, 0.16, '#7f3025');

  const group = new THREE.Group();
  group.name = 'Landmark_OAT';

  const mesh = new THREE.Mesh(b.finalizeGeometry(), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'OatAmphitheatreMesh';
  group.add(mesh);

  // Translucent warm spotlight beams active during acoustic stage jam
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
  beamGroup.visible = false;
  group.add(beamGroup);

  const [stageX, stageZ] = b.localToWorld(0, sv - 1.2);
  let concertActive = false;
  let jamTime = 0;

  function setConcertActive(active) {
    concertActive = !!active;
    beamGroup.visible = concertActive;
    return concertActive;
  }

  function update(dt) {
    if (!concertActive || dt <= 0) return;
    jamTime += dt;
    for (let i = 0; i < beams.length; i++) {
      beams[i].rotation.z = Math.sin(jamTime * 1.4 + i * 1.8) * 0.10;
      beams[i].rotation.x = Math.cos(jamTime * 1.1 + i * 1.2) * 0.08;
    }
  }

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
    setConcertActive,
    isConcertActive: () => concertActive,
    update,
  };
}
