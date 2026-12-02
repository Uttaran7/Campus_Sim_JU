import * as THREE from 'three';
import { createSimpleToonMaterial } from '../shaders/simpleToon.glsl.js';
import { computeOrientedFrame, createLocalBuilder, createBilingualSign } from './landmarkUtils.js';

/**
 * Hand-modelled Blue Earth Workshop (blue_earth_workshop):
 * Authentic exposed red-brick campus workshops with north-light sawtooth pitched roofs,
 * cobalt/indigo blue gable steel trusses & trims, sliding workshop doors, and bilingual plaque.
 */
export function buildBlueEarthWorkshop(building, sharedUniforms, toonMat = null) {
  const mat = toonMat || createSimpleToonMaterial(sharedUniforms, { useEmissive: true });
  const frame = computeOrientedFrame(building.outer);
  const { cx, cz, angleRad } = frame;
  const H = 8.4;
  const b = createLocalBuilder(cx, cz, angleRad, (building.padY || 0) - 0.12);

  // Exact multi-wing OSM workshop brick extrusion
  b.extrudeFootprint(building.outer, 0.0, 0.85, '#6b2b20', '#6b2b20', building.holes);
  b.extrudeFootprint(building.outer, 0.85, H, '#a94a36', '#793b30', building.holes);

  let signEdge = null;

  b.forEachWallEdge(building.outer, 4.0, (edge) => {
    const { len, nx, nz, put } = edge;
    // South / East road edge facing toward Main Playground / Green Zone
    if (len > 15 && (nx * 0.5 + nz * 0.8 > 0.1 || !signEdge)) {
      if (!signEdge || len > signEdge.len) signEdge = edge;
    }

    // Signature cobalt-blue top truss fascia & brick pilaster bays
    put(len * 0.5, H + 0.18, 0.18, len + 0.3, 0.42, 0.38, '#2b598a');
    if (len >= 8) {
      for (let u = 3.2; u <= len - 3.2; u += 5.2) {
        // Brick pilaster + industrial multi-pane transom window
        put(u - 2.1, H * 0.52, 0.12, 0.36, H - 0.6, 0.24, '#8d3929');
        put(u, 4.6, 0.08, 2.8, 2.2, 0.12, '#62859c', 0.85);
      }
      // Large workshop sliding cobalt-blue metal doors on ground bay
      if (len >= 18) {
        put(len * 0.32, 2.1, 0.12, 3.8, 3.6, 0.18, '#2b598a');
        put(len * 0.68, 2.1, 0.12, 3.8, 3.6, 0.18, '#2b598a');
      }
    }
  });

  // Signature north-light sawtooth bays across main hall roof with cobalt-blue gable trims
  for (const bu of [-12, -2, 8]) {
    b.gableRoof(bu, H, 12.0, 9.2, 2.4, 14.0, '#783429', false);
    b.box(bu, H + 0.25, 4.9, 9.3, 0.35, 0.32, '#2b598a');
    b.box(bu, H + 1.0, 12.0, 0.36, 2.2, 14.1, '#2b598a');
  }
  for (const bu of [-16, 4]) {
    b.gableRoof(bu, H, -11.0, 14.5, 2.3, 12.0, '#783429', true);
    b.box(bu, H + 0.25, -4.9, 14.6, 0.32, 0.32, '#2b598a');
  }

  let signInfo = null;
  if (signEdge) {
    const { len, mx, mz, edgeYaw, nx, nz, put } = signEdge;
    put(len * 0.5, 4.2, 1.5, 7.6, 0.26, 3.0, '#2b598a');
    for (const off of [-3.2, 3.2]) {
      put(len * 0.5 + off, 2.1, 2.7, 0.26, 4.1, 0.26, '#e7dfd0');
    }
    signInfo = { x: mx + nx * 3.08, z: mz + nz * 3.08, yaw: edgeYaw };
  }

  const group = new THREE.Group();
  group.name = 'Landmark_BlueEarthWorkshop';

  const mesh = new THREE.Mesh(b.finalizeGeometry(), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'BlueEarthMesh';
  group.add(mesh);

  if (signInfo) {
    group.add(
      createBilingualSign({
        bengali: 'ব্লু আর্থ ওয়ার্কশপ',
        english: 'BLUE EARTH WORKSHOP',
        width: 5.2,
        height: 1.08,
        cx: signInfo.x,
        cy: (building.padY || 0) - 0.12,
        cz: signInfo.z,
        angleRad: -signInfo.yaw,
        u: 0,
        y: 4.45,
        v: 0.05,
        bg: '#f2eee4',
        border: '#2b598a',
        ink: '#1a2736',
        sharedUniforms,
      })
    );
  }

  return { group };
}
