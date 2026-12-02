import * as THREE from 'three';
import { createSimpleToonMaterial } from '../shaders/simpleToon.glsl.js';
import { computeOrientedFrame, createLocalBuilder, createBilingualSign } from './landmarkUtils.js';

/**
 * Hand-modelled Central Library (central_library):
 * Warm limestone body, terracotta base plinth, continuous reading-floor glass ribbons,
 * rhythmic vertical concrete brise-soleil louver fins, portico canopy, rooftop skylight,
 * and bilingual Bengali + English signboard.
 */
export function buildCentralLibrary(building, sharedUniforms, toonMat = null) {
  const mat = toonMat || createSimpleToonMaterial(sharedUniforms, { useEmissive: true });
  const frame = computeOrientedFrame(building.outer);
  const { cx, cz, angleRad } = frame;
  const H = 14.8;
  const b = createLocalBuilder(cx, cz, angleRad, (building.padY || 0) - 0.12);

  // Exact OSM footprint massing
  b.extrudeFootprint(building.outer, 0.0, 1.35, '#863529', '#863529', building.holes);
  b.extrudeFootprint(building.outer, 1.35, H, '#ebe0cc', '#cfc4b1', building.holes);

  let porticoEdge = null;

  b.forEachWallEdge(building.outer, 3.5, (edge) => {
    const { len, nx, nz, put } = edge;
    // Track widest north/west road-facing facade for the entrance portico
    if (len > 14 && (nx * -0.4 + nz * -0.9 > 0.35 || !porticoEdge)) {
      if (!porticoEdge || len > porticoEdge.len) porticoEdge = edge;
    }

    // Horizontal slab drip-courses & dark parapet cap
    for (const fy of [1.38, 4.9, 8.3, 11.7, H + 0.15]) {
      put(len * 0.5, fy, 0.24, len + 0.3, 0.26, 0.52, fy > H ? '#863529' : '#dfd2bc');
    }

    // Illuminated library study floors (3 upper tiers of continuous ribbon glazing)
    for (const fy of [3.3, 6.7, 10.1, 13.3]) {
      put(len * 0.5, fy, 0.06, Math.max(1.2, len - 1.2), 1.65, 0.14, '#607d8b', 0.85);
    }

    // Signature vertical concrete brise-soleil louvers across reading facades
    if (len >= 12) {
      for (let u = 1.6; u <= len - 1.6; u += 2.4) {
        put(u, H * 0.54, 0.34, 0.22, H - 1.8, 0.52, '#f3ecdd');
      }
    }
  });

  // Grand entrance portico canopy + wide entry steps + columns on main facade
  if (porticoEdge) {
    const { len, mx, mz, edgeYaw, put } = porticoEdge;
    put(len * 0.5, 0.22, 2.4, 8.6, 0.44, 4.6, '#c8bca6');
    put(len * 0.5, 0.44, 1.8, 7.8, 0.22, 3.2, '#b9ad97');
    put(len * 0.5, 4.55, 2.0, 9.0, 0.38, 4.1, '#f4ecdb');
    put(len * 0.5, 4.78, 2.0, 9.2, 0.16, 4.3, '#863529');
    for (const off of [-3.6, -1.3, 1.3, 3.6]) {
      put(len * 0.5 + off, 2.45, 3.7, 0.36, 4.1, 0.36, '#efe7d6');
    }
    // Glass double entrance vestibule
    put(len * 0.5, 2.2, 0.3, 5.2, 3.4, 0.6, '#506f7d', 0.9);

    const signDist = 4.12;
    const signX = mx + porticoEdge.nx * signDist;
    const signZ = mz + porticoEdge.nz * signDist;
    var signCoords = { x: signX, z: signZ, yaw: edgeYaw };
  }

  // Rooftop central skylight atrium & reading-hall clerestory monitor
  b.box(4.5, H + 0.9, -1.5, 16.0, 1.7, 7.5, '#e7dcc8');
  b.box(4.5, H + 1.0, -1.5, 15.2, 0.9, 7.8, '#7599a8', 0, 0, 0, 0.7);
  b.box(4.5, H + 1.9, -1.5, 16.6, 0.28, 8.2, '#863529');

  const group = new THREE.Group();
  group.name = 'Landmark_CentralLibrary';

  const mesh = new THREE.Mesh(b.finalizeGeometry(), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.name = 'CentralLibraryMesh';
  group.add(mesh);

  if (signCoords) {
    const sign = createBilingualSign({
      bengali: 'কেন্দ্রীয় গ্রন্থাগার',
      english: 'CENTRAL LIBRARY',
      width: 5.2,
      height: 1.08,
      cx: signCoords.x,
      cy: (building.padY || 0) - 0.12,
      cz: signCoords.z,
      angleRad: -signCoords.yaw,
      u: 0,
      y: 4.58,
      v: 0.04,
      sharedUniforms,
    });
    group.add(sign);
  }

  return { group };
}
