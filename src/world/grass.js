import * as THREE from 'three';
import { LIGHTING_GLSL, LIGHTING_UNIFORM_DECLS } from '../shaders/lighting.glsl.js';

function pointInRing(x, z, ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / ((zj - zi) || 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function distToSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const l2 = dx * dx + dz * dz;
  if (l2 < 1e-8) return Math.hypot(px - ax, pz - az);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}

function createTuftGeometry() {
  // 3-blade stylized grass tuft (12 triangles)
  const pos = [];
  const norm = [];
  const uvY = [];
  const idx = [];

  for (let b = 0; b < 3; b++) {
    const ang = (b / 3) * Math.PI * 2 + 0.3;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const w = 0.085;
    const h = 0.28 + (b % 2) * 0.06;
    const bend = 0.09;

    const base = pos.length / 3;
    // Bottom left, bottom right, mid left, mid right, tip
    const pts = [
      [-w * ca, 0, -w * sa, 0.0],
      [w * ca, 0, w * sa, 0.0],
      [-w * 0.55 * ca + bend * sa * 0.4, h * 0.55, -w * 0.55 * sa - bend * ca * 0.4, 0.55],
      [w * 0.55 * ca + bend * sa * 0.4, h * 0.55, w * 0.55 * sa - bend * ca * 0.4, 0.55],
      [bend * sa, h, -bend * ca, 1.0],
    ];
    for (const [x, y, z, t] of pts) {
      pos.push(x, y, z);
      norm.push(sa * 0.35, 0.93, -ca * 0.35);
      uvY.push(t);
    }
    idx.push(base, base + 1, base + 2, base + 1, base + 3, base + 2, base + 2, base + 3, base + 4);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  geo.setAttribute('aBladeT', new THREE.Float32BufferAttribute(uvY, 1));
  geo.setIndex(idx);
  return geo;
}

export function buildCampusGrass(pack, groundPaint, sharedUniforms, detailScale = 1.0) {
  const campusRing = pack.world.campusBoundary || [];
  if (campusRing.length < 3) return null;

  const bBoxes = pack.world.buildings.map((b) => {
    const xs = b.outer.map((p) => p[0]);
    const zs = b.outer.map((p) => p[1]);
    return [Math.min(...xs) - 1.5, Math.max(...xs) + 1.5, Math.min(...zs) - 1.5, Math.max(...zs) + 1.5, b.outer];
  });
  const waterRings = pack.world.areas.filter((a) => a.kind === 'water').map((a) => a.outer);
  const roadList = pack.world.roads.map((r) => {
    const xs = r.pts.map((p) => p[0]);
    const zs = r.pts.map((p) => p[1]);
    const pad = r.width * 0.5 + 2.2;
    return [Math.min(...xs) - pad, Math.max(...xs) + pad, Math.min(...zs) - pad, Math.max(...zs) + pad, r.pts, pad];
  });

  function isGrassSpot(x, z) {
    if (!pointInRing(x, z, campusRing)) return false;
    // Leave main playing field markings clean (-47..47, -59..59)
    if (x >= -47 && x <= 47 && z >= -59 && z <= 59) return false;
    // Skip paved Aurobindo forecourt driveway & Aahar Canteen plaza
    if (x >= -34 && x <= 58 && z >= 62 && z <= 96) return false;
    for (const [xmin, xmax, zmin, zmax, ring] of bBoxes) {
      if (x >= xmin && x <= xmax && z >= zmin && z <= zmax && pointInRing(x, z, ring)) return false;
    }
    for (const wr of waterRings) {
      if (pointInRing(x, z, wr)) return false;
    }
    for (const [xmin, xmax, zmin, zmax, pts, pad] of roadList) {
      if (x >= xmin && x <= xmax && z >= zmin && z <= zmax) {
        for (let i = 0; i < pts.length - 1; i++) {
          if (distToSeg(x, z, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1]) < pad) return false;
        }
      }
    }
    return true;
  }

  let seed = 88371;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const targetCount = Math.round(14000 * detailScale);
  const xs = campusRing.map((p) => p[0]);
  const zs = campusRing.map((p) => p[1]);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minZ = Math.min(...zs), maxZ = Math.max(...zs);

  const positions = [];
  const scales = [];
  const yaws = [];

  // Scatter organic clumps (3–8 tufts per clump) so natural lawn ground remains visible between tufts
  for (let c = 0; c < Math.round(targetCount * 0.45) && positions.length / 3 < targetCount; c++) {
    const cx = minX + rand() * (maxX - minX);
    const cz = minZ + rand() * (maxZ - minZ);
    if (!isGrassSpot(cx, cz)) continue;
    const tufts = 3 + Math.floor(rand() * 5);
    for (let k = 0; k < tufts && positions.length / 3 < targetCount; k++) {
      const a = rand() * Math.PI * 2;
      const r = 0.25 + rand() * 1.9;
      const tx = cx + Math.cos(a) * r;
      const tz = cz + Math.sin(a) * r;
      if (!isGrassSpot(tx, tz)) continue;
      positions.push(tx, 0, tz);
      scales.push(0.75 + rand() * 0.65);
      yaws.push(rand() * Math.PI * 2);
    }
  }

  const count = positions.length / 3;
  if (count === 0) return null;

  const geo = createTuftGeometry();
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
      uMaxGrassDist: { value: 95.0 * Math.sqrt(detailScale) },
    }
  );

  const mat = new THREE.ShaderMaterial({
    lights: true,
    side: THREE.DoubleSide,
    uniforms,
    vertexShader: /* glsl */ `
      #include <common>
      #include <shadowmap_pars_vertex>

      attribute float aBladeT;
      uniform float uTime;
      uniform float uMaxGrassDist;
      uniform vec3 uCamPos;
      uniform sampler2D uNoiseTex;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec2 vInstXZ;
      varying float vBladeT;
      varying float vDistFade;

      void main() {
        vec4 instWorld = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float dCam = length(instWorld.xz - uCamPos.xz);
        vDistFade = 1.0 - smoothstep(uMaxGrassDist * 0.72, uMaxGrassDist, dCam);

        vec3 p = position * vDistFade;
        if (aBladeT > 0.05 && vDistFade > 0.01) {
          vec2 gustUv = (floor(instWorld.xz * 0.14 + vec2(uTime * 0.55, uTime * 0.25)) + 0.5) / 512.0;
          float gust = texture2D(uNoiseTex, gustUv).r;
          float sway = sin(uTime * 2.1 + instWorld.x * 0.37 + instWorld.z * 0.29) * 0.04 + (gust - 0.5) * 0.14;
          p.x += sway * aBladeT * aBladeT;
          p.z += sway * 0.5 * aBladeT * aBladeT;
        }

        vec4 worldPosition = instanceMatrix * vec4(p, 1.0);
        vec3 transformedNormal = normalize(normalMatrix * mat3(instanceMatrix) * normal);

        vWorldPos = worldPosition.xyz;
        vWorldNormal = vec3(0.0, 1.0, 0.0);
        vInstXZ = instWorld.xz;
        vBladeT = aBladeT;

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
      varying vec2 vInstXZ;
      varying float vBladeT;
      varying float vDistFade;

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
        if (vDistFade <= 0.02) discard;

        vec2 guv = vec2(
          (vInstXZ.x - uGroundBounds.x) / uGroundBounds.z,
          1.0 - (vInstXZ.y - uGroundBounds.y) / uGroundBounds.w
        );
        vec3 rootCol = texture2D(uGroundTex, clamp(guv, 0.001, 0.999)).rgb;
        vec3 lushTip = mix(rootCol * vec3(1.16, 1.24, 0.92), vec3(0.32, 0.48, 0.14), 0.35);
        vec3 albedo = mix(rootCol, lushTip, smoothstep(0.15, 1.0, vBladeT));

        float shadow = sampleSunShadow();
        vec3 litCol = twoTone(albedo, normalize(vWorldNormal), shadow);
        vec3 finalCol = applyFog(litCol, vWorldPos);

        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.InstancedMesh(geo, mat, count);
  mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  mesh.name = 'CampusGrassTufts';

  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    dummy.position.set(positions[i * 3], 0.0, positions[i * 3 + 2]);
    dummy.rotation.set(0, yaws[i], 0);
    const s = scales[i];
    dummy.scale.set(s, s, s);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  return mesh;
}
