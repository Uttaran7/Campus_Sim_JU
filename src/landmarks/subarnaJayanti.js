import * as THREE from 'three';
import { createSimpleToonMaterial } from '../shaders/simpleToon.glsl.js';
import { computeOrientedFrame, createLocalBuilder, createBilingualSign } from './landmarkUtils.js';

/**
 * Hand-modelled Subarna Jayanti Bhavan (subarna_jayanti):
 * Iconic 5-storey Golden Jubilee academic complex (~48m long), warm ochre/sandstone facades,
 * deep horizontal continuous chhajjas sun-shades, terracotta end stair towers,
 * ceremonial portico entrance facing the central road, and bilingual plaque.
 */
export function buildSubarnaJayanti(building, sharedUniforms, toonMat = null) {
  const mat = toonMat || createSimpleToonMaterial(sharedUniforms, { useEmissive: true });
  const frame = computeOrientedFrame(building.outer);
  const { cx, cz, angleRad } = frame;
  const H = 17.8;
  const b = createLocalBuilder(cx, cz, angleRad, (building.padY || 0) - 0.12);

  b.extrudeFootprint(building.outer, 0.0, 1.2, '#8b372a', '#8b372a', building.holes);
  b.extrudeFootprint(building.outer, 1.2, H, '#ecd5ad', '#c9baa2', building.holes);

  let entranceEdge = null;

  b.forEachWallEdge(building.outer, 4.0, (edge) => {
    const { len, nz, put } = edge;
    // South (+Z) long facade faces central campus road
    if (len > 30 && (nz > 0.5 || !entranceEdge)) {
      entranceEdge = edge;
    }

    // 5 storeys of continuous horizontal concrete chhajjas + recessed dark window ribbons
    for (let fl = 0; fl < 5; fl++) {
      const ySlab = 1.4 + fl * 3.25;
      const yWin = ySlab + 1.55;
      if (fl > 0) {
        put(len * 0.5, ySlab, 0.30, len + 0.4, 0.22, 0.62, '#f5ecda');
      }
      if (len > 14) {
        for (let u = 2.4; u <= len - 2.4; u += 3.2) {
          put(u, yWin, 0.06, 2.0, 1.75, 0.12, '#5a6e77', 0.85);
        }
      }
    }

    // Crown parapet fascia
    put(len * 0.5, H + 0.18, 0.22, len + 0.4, 0.48, 0.45, '#8b372a');
  });

  // Terracotta vertical lift/stair shafts at east & west ends
  b.box(-14.5, H * 0.53, -1.2, 6.2, H + 2.2, 13.5, '#963b2d');
  b.box(26.5, H * 0.53, -1.2, 5.8, H + 2.0, 13.5, '#963b2d');
  b.box(6.0, H + 0.9, -1.2, 12.0, 1.6, 5.5, '#dfd0b6');

  let signInfo = null;
  if (entranceEdge) {
    const { len, mx, mz, edgeYaw, nx, nz, put } = entranceEdge;
    put(len * 0.5, 0.24, 2.6, 10.5, 0.48, 5.0, '#c6b9a2');
    put(len * 0.5, 4.65, 2.3, 11.2, 0.38, 4.6, '#f4ebd7');
    put(len * 0.5, 4.92, 2.3, 11.5, 0.22, 4.8, '#8b372a');
    for (const off of [-4.4, -1.5, 1.5, 4.4]) {
      put(len * 0.5 + off, 2.4, 4.2, 0.42, 4.4, 0.42, '#f3ead8');
    }
    put(len * 0.5, 2.2, 0.35, 6.2, 3.6, 0.7, '#4f656e', 0.9);
    signInfo = { x: mx + nx * 4.66, z: mz + nz * 4.66, yaw: edgeYaw };
  }

  const group = new THREE.Group();
  group.name = 'Landmark_SubarnaJayanti';

  const mesh = new THREE.Mesh(b.finalizeGeometry(), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'SubarnaJayantiMesh';
  group.add(mesh);

  if (signInfo) {
    group.add(
      createBilingualSign({
        bengali: 'সুবর্ণ জয়ন্তী ভবন',
        english: 'SUBARNA JAYANTI BHAVAN',
        width: 5.8,
        height: 1.12,
        cx: signInfo.x,
        cy: (building.padY || 0) - 0.12,
        cz: signInfo.z,
        angleRad: -signInfo.yaw,
        u: 0,
        y: 4.88,
        v: 0.06,
        sharedUniforms,
      })
    );
  }

  return { group };
}
