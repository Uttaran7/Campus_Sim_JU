import * as THREE from 'three';

// Warm sunny Kolkata late-afternoon (~16:00) defaults for Milestone 1.
// Milestone 2 expands this into a full keyframed Kolkata time-of-day table.
export function createSharedUniforms(noiseTex) {
  // Sun from WSW at ~29 deg elevation
  const sunDir = new THREE.Vector3(-0.78, 0.49, 0.39).normalize();

  return {
    uSunDir: { value: sunDir },
    uSunTint: { value: new THREE.Color().setRGB(1.03, 0.95, 0.84, THREE.LinearSRGBColorSpace) },
    uSunColor: { value: new THREE.Color().setRGB(1.0, 0.91, 0.74, THREE.LinearSRGBColorSpace) },
    uShadeMul: { value: new THREE.Color().setRGB(0.39, 0.50, 0.64, THREE.LinearSRGBColorSpace) },
    uBounce: { value: new THREE.Color().setRGB(0.11, 0.08, 0.04, THREE.LinearSRGBColorSpace) },
    uSkyTop: { value: new THREE.Color('#2d72b8') },
    uSkyMid: { value: new THREE.Color('#6eaadd') },
    uHorizon: { value: new THREE.Color('#c7ddf0') },
    uHorizonSun: { value: new THREE.Color('#f7dfbc') },
    uFog: { value: new THREE.Vector4(0.00024, 0.00008, 1 / 38, 0.9) },
    uFogDesat: { value: 0.16 },
    uCamPos: { value: new THREE.Vector3() },
    uNoiseTex: { value: noiseTex },
    uNight: { value: 0.0 },
    uRain: { value: 0.0 },
    uLightning: { value: 0.0 },
    uTime: { value: 0.0 },
  };
}

export const LIGHTING_UNIFORM_DECLS = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunTint;
uniform vec3 uShadeMul;
uniform vec3 uBounce;
uniform vec3 uHorizon;
uniform vec3 uHorizonSun;
uniform vec4 uFog;
uniform float uFogDesat;
uniform vec3 uCamPos;
uniform sampler2D uNoiseTex;
uniform float uNight;
`;

export const LIGHTING_GLSL = /* glsl */ `
float luma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

float hashTex(vec2 cell) {
  vec2 uv = (floor(cell) + 0.5) / 512.0;
  return texture2D(uNoiseTex, uv).r;
}

float smoothValueNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = hashTex(i);
  float b = hashTex(i + vec2(1.0, 0.0));
  float d = hashTex(i + vec2(0.0, 1.0));
  float e = hashTex(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(d, e, u.x), u.y);
}

vec3 twoTone(vec3 albedo, vec3 n, float shadow) {
  float ndl = dot(n, uSunDir);
  float lit = smoothstep(-0.05, 0.12, ndl) * shadow;
  float wall = 1.0 - abs(n.y);

  vec3 sun = albedo * uSunTint;
  vec3 form = albedo * mix(uShadeMul, vec3(0.79, 0.81, 0.86), 0.58) + albedo * uBounce * wall;
  vec3 castSh = albedo * uShadeMul + albedo * uBounce * wall * 0.5;
  vec3 shade = ndl < 0.0 ? form : castSh;

  // Keep shade consistently darker than sunlit surfaces while sun dominates
  float cap = 0.62 * luma(sun) / max(luma(shade), 1e-4);
  shade *= min(1.0, cap);

  sun *= mix(1.0, mix(0.84, 1.0, clamp(ndl, 0.0, 1.0)), wall);
  return mix(shade, sun, lit);
}

vec3 horizonColor(vec3 dir) {
  vec2 d2 = normalize(vec2(dir.x, dir.z) + vec2(1e-5));
  vec2 s2 = normalize(vec2(uSunDir.x, uSunDir.z) + vec2(1e-5));
  float toSun = pow(max(dot(d2, s2), 0.0), 4.0);
  return mix(uHorizon, uHorizonSun, toSun);
}

vec3 applyFog(vec3 col, vec3 worldPos) {
  vec3 v = worldPos - uCamPos;
  float d = max(length(v), 1e-4);
  float fd = 1.0 - exp(-uFog.x * d);

  float k = uFog.z;
  float dy = v.y;
  float hInt = abs(dy) > 0.01
    ? (exp(-k * uCamPos.y) - exp(-k * worldPos.y)) / (k * dy) * d
    : exp(-k * uCamPos.y) * d;
  float fh = 1.0 - exp(-uFog.y * max(hInt, 0.0));
  float f = min(1.0 - (1.0 - fd) * (1.0 - fh), uFog.w);

  vec3 grey = vec3(dot(col, vec3(0.299, 0.587, 0.114)));
  col = mix(col, grey, uFogDesat * f);
  return mix(col, horizonColor(v / d), f);
}

vec3 applyFogE(vec3 col, vec3 emission, vec3 worldPos) {
  return applyFog(col, worldPos) + emission;
}
`;
