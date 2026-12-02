import * as THREE from 'three';
import { createSimpleToonMaterial } from '../shaders/simpleToon.glsl.js';
import { computeOrientedFrame, createLocalBuilder, createBilingualSign } from './landmarkUtils.js';

/**
 * Hand-modelled TEQIP Building (teqip):
 * Contemporary H-wing engineering & research complex in crisp sandstone off-white,
 * deep teal curtain-glass ribbons, bold terracotta elevator/stair tower accent,
 * glazed rooftop pavilion, solar panels, and bilingual plaque.
 */
export function buildTeqipBuilding(building, sharedUniforms, toonMat = null) {
  const mat = toonMat || createSimpleToonMaterial(sharedUniforms, { useEmissive: true });
  const frame = computeOrientedFrame(building.outer);
  const { cx, cz, angleRad } = frame;
  const H = 16.2;
  const b = createLocalBuilder(cx, cz, angleRad, (building.padY || 0) - 0.12);

  // Exact H-wing OSM extrusion
  b.extrudeFootprint(building.outer, 0.0, 1.1, '#783329', '#783329', building.holes);
  b.extrudeFootprint(building.outer, 1.1, H, '#efe8da', '#ccc2b2', building.holes);

  let frontEdge = null;

  b.forEachWallEdge(building.outer, 3.0, (edge) => {
    const { len, nx, nz, put } = edge;
    // Prefer long south/east-facing wing facade
    if (len >= 12 && (nx * 0.6 + nz * 0.5 > 0.1 || !frontEdge)) {
      if (!frontEdge || len > frontEdge.len) frontEdge = edge;
    }

    // Crisp horizontal spandrel & shade bands for 4 tech levels
    for (const fy of [1.2, 4.9, 8.6, 12.3, H + 0.12]) {
      put(len * 0.5, fy, 0.18, len + 0.2, 0.24, 0.36, fy > H ? '#b94a2d' : '#ded5c5');
    }

    // Deep teal glass curtain ribbon per floor
    if (len >= 5.5) {
      for (const fy of [3.1, 6.8, 10.5, 14.2]) {
        put(len * 0.5, fy, 0.05, Math.max(1.4, len - 1.8), 1.85, 0.12, '#447687', 0.85);
      }
      // Subtle vertical mullions
      for (let u = 2.4; u <= len - 2.4; u += 3.2) {
        put(u, H * 0.52, 0.14, 0.18, H - 1.6, 0.22, '#e2dacb');
      }
    }
  });

  // Bold projecting central terracotta stair-core & glazed atrium spine rising above roofline
  b.box(0, H * 0.56, 0, 7.2, H + 1.8, 9.6, '#b84b2e');
  b.box(0, H * 0.58, 0, 7.6, H + 0.6, 6.2, '#497d8e', 0, 0, 0, 0.9);
  b.box(0, H + 1.9, 0, 7.6, 0.35, 10.0, '#f2ebde');

  // Rooftop solar panel array tilted warmly toward sun
  for (const su of [-9, -3, 3, 9]) {
    b.box(su, H + 0.75, -10, 4.2, 0.12, 2.4, '#243c56', 0, 0.38);
    b.box(su, H + 0.75, 10, 4.2, 0.12, 2.4, '#243c56', 0, 0.38);
  }

  let signInfo = null;
  if (frontEdge) {
    const { len, mx, mz, edgeYaw, nx, nz, put } = frontEdge;
    put(len * 0.5, 0.22, 2.1, 7.4, 0.44, 4.0, '#bdb3a0');
    put(len * 0.5, 4.45, 2.1, 8.2, 0.32, 4.2, '#b84b2e');
    for (const off of [-3.3, 3.3]) {
      put(len * 0.5 + off, 2.25, 3.8, 0.34, 4.2, 0.34, '#e6ded0');
    }
    put(len * 0.5, 2.2, 0.28, 4.8, 3.5, 0.55, '#467483', 0.9);
    signInfo = { x: mx + nx * 4.24, z: mz + nz * 4.24, yaw: edgeYaw };
  }

  const group = new THREE.Group();
  group.name = 'Landmark_TEQIP';

  const mesh = new THREE.Mesh(b.finalizeGeometry(), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'TeqipMesh';
  group.add(mesh);

  if (signInfo) {
    group.add(
      createBilingualSign({
        bengali: 'টিকিউআইপি ভবন',
        english: 'TEQIP BUILDING',
        width: 4.8,
        height: 1.05,
        cx: signInfo.x,
        cy: (building.padY || 0) - 0.12,
        cz: signInfo.z,
        angleRad: -signInfo.yaw,
        u: 0,
        y: 4.5,
        v: 0.04,
        sharedUniforms,
      })
    );
  }

  return { group };
}
