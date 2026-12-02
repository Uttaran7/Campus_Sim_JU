import * as THREE from 'three';
import { createSimpleToonMaterial } from '../shaders/simpleToon.glsl.js';
import { computeOrientedFrame, createLocalBuilder, createBilingualSign } from './landmarkUtils.js';

/**
 * Hand-modelled Gandhi Bhavan (gandhi_bhavan):
 * L-shaped heritage red brick & cream auditorium complex with colonnade verandah arches,
 * pitched gabled auditorium roof, curved entry steps, warm verandah lanterns, and bilingual plaque.
 */
export function buildGandhiBhavan(building, sharedUniforms, toonMat = null) {
  const mat = toonMat || createSimpleToonMaterial(sharedUniforms, { useEmissive: true });
  const frame = computeOrientedFrame(building.outer);
  const { cx, cz, angleRad } = frame;
  const H = 11.4;
  const b = createLocalBuilder(cx, cz, angleRad, (building.padY || 0) - 0.12);

  // Exact L-shaped heritage red brick OSM footprint
  b.extrudeFootprint(building.outer, 0.0, 1.0, '#6a231c', '#6a231c', building.holes);
  b.extrudeFootprint(building.outer, 1.0, H, '#983d2e', '#b9583e', building.holes);

  let porticoEdge = null;

  b.forEachWallEdge(building.outer, 4.0, (edge) => {
    const { len, nx, nz, put } = edge;
    // East/South road-facing facade (+X/+Z) gets grand colonnade & auditorium porch
    if (len > 22 && (nx * 0.8 + nz * 0.4 > 0.2 || !porticoEdge)) {
      if (!porticoEdge || len > porticoEdge.len) porticoEdge = edge;
    }

    // Cream sandstone belt trim & cornice
    for (const fy of [1.05, 5.2, 9.6, H + 0.1]) {
      put(len * 0.5, fy, 0.16, len + 0.2, 0.26, 0.34, '#f0e2c5');
    }

    // Tall auditorium windows with cream frames
    if (len >= 8) {
      for (let u = 2.6; u <= len - 2.6; u += 4.2) {
        put(u, 3.2, 0.10, 1.75, 2.2, 0.14, '#728991', 0.85);
        put(u, 7.4, 0.10, 1.75, 2.2, 0.14, '#728991', 0.85);
      }
    }
  });

  // Pitched gabled auditorium roof over main hall spine + raised stage fly-tower block
  b.gableRoof(4.5, H, -6.5, 42.0, 3.2, 20.0, '#782e24', true);
  b.box(-6.0, H + 1.1, 4.0, 16.0, 2.2, 16.0, '#893427');
  b.box(-6.0, H + 2.3, 4.0, 16.4, 0.25, 16.4, '#efe1c4');

  let signInfo = null;
  if (porticoEdge) {
    const { len, mx, mz, edgeYaw, nx, nz, put } = porticoEdge;
    // Extended front colonnade verandah + steps + warm lanterns
    put(len * 0.5, 0.25, 2.2, Math.min(len - 4, 24), 0.50, 4.4, '#d3c4aa');
    put(len * 0.5, 4.85, 2.0, Math.min(len - 3, 24.4), 0.42, 4.2, '#f2e5cb');
    put(len * 0.5, 5.2, 2.0, Math.min(len - 3, 24.8), 0.28, 4.5, '#782e24');
    for (let u = len * 0.5 - 10; u <= len * 0.5 + 10; u += 4.0) {
      put(u, 2.65, 3.7, 0.42, 4.3, 0.42, '#f3e7cf');
      put(u, 4.2, 3.9, 0.24, 0.26, 0.24, '#ffda88', 1.15);
    }
    put(len * 0.5, 2.3, 0.3, 6.0, 3.6, 0.55, '#594235', 0.8);
    signInfo = { x: mx + nx * 4.18, z: mz + nz * 4.18, yaw: edgeYaw };
  }

  const group = new THREE.Group();
  group.name = 'Landmark_GandhiBhavan';

  const mesh = new THREE.Mesh(b.finalizeGeometry(), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'GandhiBhavanMesh';
  group.add(mesh);

  if (signInfo) {
    group.add(
      createBilingualSign({
        bengali: 'গান্ধী ভবন',
        english: 'GANDHI BHAVAN',
        width: 5.0,
        height: 1.08,
        cx: signInfo.x,
        cy: (building.padY || 0) - 0.12,
        cz: signInfo.z,
        angleRad: -signInfo.yaw,
        u: 0,
        y: 5.05,
        v: 0.05,
        sharedUniforms,
      })
    );
  }

  return { group };
}
