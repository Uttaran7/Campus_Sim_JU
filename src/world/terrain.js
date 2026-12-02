import * as THREE from 'three';
import { LIGHTING_GLSL, LIGHTING_UNIFORM_DECLS } from '../shaders/lighting.glsl.js';
import { createPaintedGround } from './groundCanvas.js';

function createGroundMaterial(sharedUniforms, groundPaint) {
  const uniforms = Object.assign(
    THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    sharedUniforms,
    {
      uGroundTex: { value: groundPaint.texture },
      uGroundBounds: {
        value: new THREE.Vector4(
          groundPaint.minX,
          groundPaint.minZ,
          groundPaint.maxX - groundPaint.minX,
          groundPaint.maxZ - groundPaint.minZ
        ),
      },
    }
  );

  return new THREE.ShaderMaterial({
    lights: true,
    side: THREE.FrontSide,
    uniforms,
    vertexShader: /* glsl */ `
      #include <common>
      #include <shadowmap_pars_vertex>

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vec3 transformedNormal = normalize(normalMatrix * normal);

        vWorldPos = worldPosition.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);

        #include <shadowmap_vertex>
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <packing>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>

      ${LIGHTING_UNIFORM_DECLS}
      ${LIGHTING_GLSL}

      uniform sampler2D uGroundTex;
      uniform vec4 uGroundBounds;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      float sampleSunShadow() {
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec4 sc = vDirectionalShadowCoord[0];
          vec2 suv = sc.xy / max(sc.w, 1e-4);
          float edge = max(abs(suv.x - 0.5), abs(suv.y - 0.5)) * 2.0;
          float rimFade = smoothstep(0.84, 1.0, edge);
          float sh = getShadow(
            directionalShadowMap[0],
            directionalLightShadows[0].shadowMapSize,
            directionalLightShadows[0].shadowIntensity,
            directionalLightShadows[0].shadowBias,
            directionalLightShadows[0].shadowRadius,
            sc
          );
          return mix(sh, 1.0, rimFade);
        #else
          return 1.0;
        #endif
      }

      void main() {
        vec3 n = normalize(vWorldNormal);
        vec2 uv = vec2(
          (vWorldPos.x - uGroundBounds.x) / uGroundBounds.z,
          1.0 - (vWorldPos.z - uGroundBounds.y) / uGroundBounds.w
        );
        vec3 albedo = texture2D(uGroundTex, clamp(uv, 0.001, 0.999)).rgb;

        // World-space fine painterly grain so ground stays crisp up close
        float mid = smoothValueNoise(vWorldPos.xz * 0.26);
        float fine = smoothValueNoise(vWorldPos.xz * 2.1);
        albedo *= 0.94 + (mid - 0.5) * 0.08 + (fine - 0.5) * 0.06;

        float shadow = sampleSunShadow();
        vec3 litCol = twoTone(albedo, n, shadow);
        vec3 finalCol = applyFog(litCol, vWorldPos);

        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createWaterMaterial(sharedUniforms, waterHex) {
  const uniforms = Object.assign(
    THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    sharedUniforms,
    {
      uWaterColor: { value: new THREE.Color(waterHex) },
    }
  );

  return new THREE.ShaderMaterial({
    lights: true,
    side: THREE.FrontSide,
    uniforms,
    vertexShader: /* glsl */ `
      #include <common>
      #include <shadowmap_pars_vertex>
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vec3 transformedNormal = normalize(normalMatrix * normal);
        vWorldPos = worldPosition.xyz;
        vWorldNormal = vec3(0.0, 1.0, 0.0);
        #include <shadowmap_vertex>
        gl_Position = projectionMatrix * viewMatrix * worldPosition;
      }
    `,
    fragmentShader: /* glsl */ `
      #include <common>
      #include <packing>
      #include <lights_pars_begin>
      #include <shadowmap_pars_fragment>

      ${LIGHTING_UNIFORM_DECLS}
      ${LIGHTING_GLSL}

      uniform vec3 uWaterColor;
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;

      float sampleSunShadow() {
        #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
          vec4 sc = vDirectionalShadowCoord[0];
          vec2 suv = sc.xy / max(sc.w, 1e-4);
          float edge = max(abs(suv.x - 0.5), abs(suv.y - 0.5)) * 2.0;
          float rimFade = smoothstep(0.84, 1.0, edge);
          float sh = getShadow(
            directionalShadowMap[0],
            directionalLightShadows[0].shadowMapSize,
            directionalLightShadows[0].shadowIntensity,
            directionalLightShadows[0].shadowBias,
            directionalLightShadows[0].shadowRadius,
            sc
          );
          return mix(sh, 1.0, rimFade);
        #else
          return 1.0;
        #endif
      }

      void main() {
        vec2 p = vWorldPos.xz;
        float r1 = smoothValueNoise(p * 0.35 + vec2(uTime * 0.22, -uTime * 0.14));
        float r2 = smoothValueNoise(p * 0.85 - vec2(uTime * 0.18, uTime * 0.20));
        vec3 rippleN = normalize(vec3((r1 - 0.5) * 0.18, 1.0, (r2 - 0.5) * 0.18));

        vec3 viewDir = normalize(vWorldPos - uCamPos);
        float fres = pow(1.0 - max(abs(viewDir.y), 0.0), 2.8);
        vec3 reflDir = reflect(viewDir, rippleN);
        vec3 skyRefl = horizonColor(vec3(reflDir.x, max(0.08, reflDir.y), reflDir.z));

        vec3 albedo = mix(uWaterColor * (0.90 + r1 * 0.18), skyRefl, clamp(fres * 0.62, 0.08, 0.72));
        float shadow = mix(0.60, 1.0, sampleSunShadow());
        vec3 litCol = twoTone(albedo, rippleN, shadow);
        vec3 finalCol = applyFog(litCol, vWorldPos);

        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function signedAreaXZ(ring) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, z1] = ring[i];
    const [x2, z2] = ring[(i + 1) % ring.length];
    a += x1 * z2 - x2 * z1;
  }
  return 0.5 * a;
}

function orientRingForTop(ring, wantCCW_UV) {
  const isCCW_UV = signedAreaXZ(ring) < 0;
  return isCCW_UV === wantCCW_UV ? ring : [...ring].reverse();
}

function buildGridMesh(grid, mat) {
  const { minX, minZ, step, nx, nz, data } = grid;
  const pos = new Float32Array(nx * nz * 3);
  const norm = new Float32Array(nx * nz * 3);

  for (let iz = 0; iz < nz; iz++) {
    const z = minZ + iz * step;
    for (let ix = 0; ix < nx; ix++) {
      const x = minX + ix * step;
      const i = iz * nx + ix;
      pos[i * 3] = x;
      pos[i * 3 + 1] = data[i];
      pos[i * 3 + 2] = z;

      const hL = data[iz * nx + Math.max(0, ix - 1)];
      const hR = data[iz * nx + Math.min(nx - 1, ix + 1)];
      const hD = data[Math.max(0, iz - 1) * nx + ix];
      const hU = data[Math.min(nz - 1, iz + 1) * nx + ix];
      const gx = (hR - hL) / (2 * step);
      const gz = (hU - hD) / (2 * step);
      const invLen = 1 / Math.hypot(gx, 1, gz);
      norm[i * 3] = -gx * invLen;
      norm[i * 3 + 1] = invLen;
      norm[i * 3 + 2] = -gz * invLen;
    }
  }

  const indices = [];
  for (let iz = 0; iz < nz - 1; iz++) {
    for (let ix = 0; ix < nx - 1; ix++) {
      const a = iz * nx + ix;
      const b = a + 1;
      const c = a + nx;
      const d = c + 1;
      indices.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(norm, 3));
  geo.setIndex(indices);

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  return mesh;
}

function buildWaterMesh(areas, waterHex, sharedUniforms) {
  const pos = [];
  const norm = [];
  const idx = [];

  for (const a of areas) {
    if (a.kind !== 'water' || !a.outer || a.outer.length < 3) continue;
    const ccwOuter = orientRingForTop(a.outer, true);
    const cwHoles = (a.holes || []).filter((h) => h && h.length >= 3).map((h) => orientRingForTop(h, false));
    let tris;
    try {
      tris = THREE.ShapeUtils.triangulateShape(
        ccwOuter.map(([x, z]) => new THREE.Vector2(x, -z)),
        cwHoles.map((h) => h.map(([x, z]) => new THREE.Vector2(x, -z)))
      );
    } catch {
      continue;
    }
    if (!tris || tris.length === 0) continue;

    const pts = [...ccwOuter, ...cwHoles.flat()];
    const base = pos.length / 3;
    for (const [x, z] of pts) {
      pos.push(x, 0.03, z);
      norm.push(0, 1, 0);
    }
    for (const [ia, ib, ic] of tris) {
      const pA = pts[ia], pB = pts[ib], pC = pts[ic];
      const ny = (pB[1] - pA[1]) * (pC[0] - pA[0]) - (pB[0] - pA[0]) * (pC[1] - pA[1]);
      if (ny >= 0) idx.push(base + ia, base + ib, base + ic);
      else idx.push(base + ia, base + ic, base + ib);
    }
  }

  if (idx.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, createWaterMaterial(sharedUniforms, waterHex));
  mesh.receiveShadow = true;
  mesh.name = 'WaterMerged';
  return mesh;
}

export function buildTerrainAndCover(pack, sharedUniforms, isTouch = false) {
  const { core, outer } = pack.heightGrids;

  function sampleGrid(g, x, z) {
    const fx = (x - g.minX) / g.step;
    const fz = (z - g.minZ) / g.step;
    const ix = Math.max(0, Math.min(g.nx - 2, Math.floor(fx)));
    const iz = Math.max(0, Math.min(g.nz - 2, Math.floor(fz)));
    const tx = Math.max(0, Math.min(1, fx - ix));
    const tz = Math.max(0, Math.min(1, fz - iz));
    const d = g.data;
    const nx = g.nx;
    const h00 = d[iz * nx + ix];
    const h10 = d[iz * nx + ix + 1];
    const h01 = d[(iz + 1) * nx + ix];
    const h11 = d[(iz + 1) * nx + ix + 1];
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz;
  }

  const coreMaxX = core.minX + (core.nx - 1) * core.step;
  const coreMaxZ = core.minZ + (core.nz - 1) * core.step;

  function sampleHeight(x, z) {
    if (x >= core.minX && x <= coreMaxX && z >= core.minZ && z <= coreMaxZ) {
      return sampleGrid(core, x, z);
    }
    return sampleGrid(outer, x, z);
  }

  const groundPaint = createPaintedGround(pack, isTouch);
  const groundMat = createGroundMaterial(sharedUniforms, groundPaint);

  const group = new THREE.Group();
  group.name = 'TerrainAndCover';

  const outerMesh = buildGridMesh(outer, groundMat);
  outerMesh.position.y = -0.14;
  outerMesh.name = 'OuterTerrain';
  group.add(outerMesh);

  const coreMesh = buildGridMesh(core, groundMat);
  coreMesh.name = 'CoreTerrain';
  group.add(coreMesh);

  const waterMesh = buildWaterMesh(pack.world.areas, pack.styles.ground.water, sharedUniforms);
  if (waterMesh) group.add(waterMesh);

  return {
    group,
    groundPaint,
    sampleHeight,
  };
}
