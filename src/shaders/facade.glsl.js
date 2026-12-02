import * as THREE from 'three';
import { LIGHTING_GLSL, LIGHTING_UNIFORM_DECLS } from './lighting.glsl.js';

/**
 * Shared procedural facade ShaderMaterial for JU campus buildings:
 * - vertical plaster / brick gradient
 * - brick bond & powder-blue/white architectural variations
 * - projecting chajja sunshade drop-shadows above every window bay
 * - mullioned sage/slate louvered glass + pale frames + night window glow
 */
export function createFacadeMaterial(sharedUniforms) {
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

      attribute vec3 aWallBottom;
      attribute vec3 aWallTop;
      attribute vec3 aTrim;
      attribute vec3 aGlass;
      attribute vec4 aParams;       // x: floorH, y: winW, z: winSpacing, w: partType (0=wall, 1=roof, 2=parapet, 3=rooftop)
      attribute vec4 aBuildingSpan; // x: baseY, y: height, z: winRatioY, w: styleFlag
      attribute float aEdgeDist;

      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      varying vec3 vWallBottom;
      varying vec3 vWallTop;
      varying vec3 vTrim;
      varying vec3 vGlass;
      varying vec4 vParams;
      varying vec4 vBuildingSpan;
      varying float vEdgeDist;

      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vec3 transformedNormal = normalize(normalMatrix * normal);

        vWorldPos = worldPosition.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        vWallBottom = aWallBottom;
        vWallTop = aWallTop;
        vTrim = aTrim;
        vGlass = aGlass;
        vParams = aParams;
        vBuildingSpan = aBuildingSpan;
        vEdgeDist = aEdgeDist;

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
      varying vec3 vWallBottom;
      varying vec3 vWallTop;
      varying vec3 vTrim;
      varying vec3 vGlass;
      varying vec4 vParams;
      varying vec4 vBuildingSpan;
      varying float vEdgeDist;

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
        float partType = vParams.w;

        float n1 = smoothValueNoise(vWorldPos.xz * 0.30 + vWorldPos.yy * 0.45);
        float n2 = smoothValueNoise(vWorldPos.xz * 1.6 - vWorldPos.yy * 1.2);
        float plasterVar = (n1 - 0.5) * 0.08 + (n2 - 0.5) * 0.04;

        vec3 albedo = vWallTop;
        vec3 emission = vec3(0.0);

        if (partType < 0.5) {
          float localY = max(0.0, vWorldPos.y - vBuildingSpan.x);
          float height = max(vBuildingSpan.y, 1.0);
          float gradT = clamp(localY / height, 0.0, 1.0);
          float styleFlag = vBuildingSpan.w;

          albedo = mix(vWallBottom, vWallTop, gradT);
          albedo *= 1.0 + plasterVar;

          // Subtle brick bond texture for exposed red-brick JU blocks
          if (styleFlag > 0.5 && styleFlag < 1.5) {
            float row = floor(localY / 0.18);
            float col = fract(vEdgeDist / 0.42 + mod(row, 2.0) * 0.5);
            float mortar = step(0.90, fract(localY / 0.18)) + step(0.92, col);
            albedo = mix(albedo, vTrim * 0.72, clamp(mortar, 0.0, 1.0) * 0.25);
          }

          // Base plinth course (bottom 0.65m)
          float plinthMask = 1.0 - smoothstep(0.55, 0.70, localY);
          albedo = mix(albedo, mix(vWallBottom * 0.65, vTrim * 0.85, 0.35), plinthMask);

          // Top cornice band (top 0.50m)
          float corniceMask = smoothstep(height - 0.58, height - 0.35, localY);
          albedo = mix(albedo, vTrim, corniceMask);

          float floorH = max(vParams.x, 2.5);
          float winW = vParams.y;
          float winSpacing = max(vParams.z, winW + 0.5);
          float winRatioY = vBuildingSpan.z;

          float inWindowBand = step(0.95, localY) * step(localY, height - 0.70);
          if (inWindowBand > 0.5) {
            float fy = fract(localY / floorH);
            float fx = fract(vEdgeDist / winSpacing);

            // Prominent Kolkata horizontal floor band / verandah stringcourse
            float slab = 1.0 - smoothstep(0.0, 0.10, fy);
            albedo = mix(albedo, vTrim, slab * 0.82);

            float wxHalf = (winW / winSpacing) * 0.5;
            float winBot = 0.22;
            float winTop = winBot + winRatioY;

            // Projecting chajja sunshade above window + drop shadow beneath it
            float chajjaX = step(abs(fx - 0.5), wxHalf + 0.09);
            float chajjaBand = step(winTop + 0.02, fy) * step(fy, winTop + 0.085);
            float chajjaShadow = step(winTop - 0.07, fy) * step(fy, winTop + 0.02);
            if (chajjaX * chajjaBand > 0.5) {
              albedo = mix(albedo, vTrim * 1.02, 0.92);
            } else if (chajjaX * chajjaShadow > 0.5) {
              albedo *= 0.66;
            }

            // Pale outer window frame
            float frameX = step(abs(fx - 0.5), wxHalf + 0.045);
            float frameY = step(winBot - 0.035, fy) * step(fy, winTop + 0.025);
            if (frameX * frameY > 0.5) {
              albedo = mix(albedo, vec3(0.84, 0.82, 0.77), 0.78);
            }

            // Recessed window pane with mullions & horizontal louver lines
            float inX = step(abs(fx - 0.5), wxHalf);
            float inY = step(winBot, fy) * step(fy, winTop);
            if (inX * inY > 0.5) {
              float cellNoise = hashTex(vec2(floor(vEdgeDist / winSpacing), floor(localY / floorH)));
              float paneT = clamp((fy - winBot) / winRatioY, 0.0, 1.0);
              vec3 skyGlass = mix(vGlass * 0.82, vGlass * 1.25 + vec3(0.04, 0.07, 0.09), paneT);

              // Subtle cross-mullion grid inside window
              float midX = step(abs(fx - 0.5), 0.024);
              float midY = step(abs(paneT - 0.5), 0.035);
              float louver = step(0.84, fract(paneT * 7.0)) * 0.25;
              vec3 frameCol = vec3(0.68, 0.69, 0.66);
              albedo = mix(skyGlass * (1.0 - louver), frameCol, max(midX, midY) * 0.75);

              if (uNight > 0.01 && cellNoise > 0.42) {
                float litWin = (1.0 - max(midX, midY) * 0.85);
                emission = vec3(1.0, 0.76, 0.38) * uNight * (0.45 + cellNoise * 0.55) * litWin;
              }
            }
          }
        } else if (partType < 1.5) {
          albedo = vWallBottom * (0.93 + n1 * 0.14);
        } else if (partType < 2.5) {
          albedo = vTrim * (0.96 + plasterVar * 0.5);
        } else {
          // Rooftop penthouse / overhead water tank
          albedo = mix(vTrim, vWallTop, 0.55) * (0.94 + n1 * 0.10);
        }

        float shadow = sampleSunShadow();
        vec3 litCol = twoTone(albedo, n, shadow);
        vec3 finalCol = applyFogE(litCol, emission, vWorldPos);

        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
