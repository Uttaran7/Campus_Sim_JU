import * as THREE from 'three';
import { LIGHTING_GLSL, LIGHTING_UNIFORM_DECLS } from './lighting.glsl.js';

/**
 * Shared vertex-colored two-tone shader with optional night emission (for lamps)
 * and horizon fog, used by campus wall, props, and hand-modelled landmarks.
 */
export function createSimpleToonMaterial(sharedUniforms, { useEmissive = false, verticalShade = false } = {}) {
  const uniforms = Object.assign(
    THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    sharedUniforms
  );

  return new THREE.ShaderMaterial({
    lights: true,
    side: THREE.FrontSide,
    uniforms,
    vertexShader: /* glsl */ `
      #include <common>
      #include <shadowmap_pars_vertex>

      attribute vec3 aColor;
      ${useEmissive ? 'attribute float aEmissive;' : ''}

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vColor;
      ${useEmissive ? 'varying float vEmissive;' : ''}

      void main() {
        vec4 localPos = vec4(position, 1.0);
        vec3 localNrm = normal;
        #ifdef USE_INSTANCING
          localPos = instanceMatrix * localPos;
          localNrm = mat3(instanceMatrix) * localNrm;
        #endif

        vec4 worldPosition = modelMatrix * localPos;
        vec3 transformedNormal = normalize(normalMatrix * localNrm);

        vWorldPos = worldPosition.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * localNrm);
        vColor = aColor;
        #ifdef USE_INSTANCING_COLOR
          vColor *= instanceColor;
        #endif
        ${useEmissive ? 'vEmissive = aEmissive;' : ''}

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

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vColor;
      ${useEmissive ? 'varying float vEmissive;' : ''}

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
        float n1 = smoothValueNoise(vWorldPos.xz * 0.42 + vWorldPos.yy * 0.35);
        vec3 albedo = vColor * (0.95 + n1 * 0.08);
        ${verticalShade ? 'albedo *= mix(0.88, 1.04, clamp(vWorldPos.y / 14.0, 0.0, 1.0));' : ''}

        float shadow = sampleSunShadow();
        vec3 litCol = twoTone(albedo, n, shadow);
        vec3 emission = vec3(0.0);
        ${useEmissive ? 'emission = vec3(1.0, 0.72, 0.32) * vEmissive * smoothstep(0.18, 0.85, uNight) * 1.9;' : ''}

        vec3 finalCol = applyFogE(litCol, emission, vWorldPos);
        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
