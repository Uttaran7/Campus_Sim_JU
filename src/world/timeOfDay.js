import * as THREE from 'three';

const KEYS = [
  {
    h: 0.0,
    skyTop: '#091225',
    skyMid: '#122242',
    horizon: '#1b3158',
    horizonSun: '#213a66',
    sunTint: [0.24, 0.31, 0.50],
    sunColor: [0.35, 0.44, 0.65],
    shadeMul: [0.13, 0.19, 0.33],
    bounce: [0.03, 0.03, 0.05],
    fog: [0.00038, 0.00012, 1 / 42, 0.88],
    fogDesat: 0.14,
    night: 1.0,
  },
  {
    h: 5.2,
    skyTop: '#16274d',
    skyMid: '#314c7d',
    horizon: '#68799e',
    horizonSun: '#c4866c',
    sunTint: [0.45, 0.44, 0.58],
    sunColor: [0.75, 0.62, 0.58],
    shadeMul: [0.22, 0.28, 0.46],
    bounce: [0.05, 0.04, 0.05],
    fog: [0.00034, 0.00011, 1 / 40, 0.88],
    fogDesat: 0.15,
    night: 0.55,
  },
  {
    h: 6.2,
    skyTop: '#2c5a99',
    skyMid: '#7ea2c9',
    horizon: '#ecc6a0',
    horizonSun: '#ffd59c',
    sunTint: [1.08, 0.83, 0.62],
    sunColor: [1.15, 0.84, 0.56],
    shadeMul: [0.34, 0.43, 0.61],
    bounce: [0.10, 0.07, 0.04],
    fog: [0.00030, 0.00010, 1 / 38, 0.88],
    fogDesat: 0.15,
    night: 0.08,
  },
  {
    h: 9.0,
    skyTop: '#2366b5',
    skyMid: '#68a6dd',
    horizon: '#cce1f2',
    horizonSun: '#f8e6c6',
    sunTint: [1.04, 0.98, 0.90],
    sunColor: [1.05, 0.96, 0.84],
    shadeMul: [0.39, 0.50, 0.65],
    bounce: [0.11, 0.08, 0.04],
    fog: [0.00022, 0.00007, 1 / 36, 0.86],
    fogDesat: 0.16,
    night: 0.0,
  },
  {
    h: 12.5,
    skyTop: '#1c5fb0',
    skyMid: '#62a4df',
    horizon: '#d4e6f5',
    horizonSun: '#faf0db',
    sunTint: [1.05, 1.00, 0.94],
    sunColor: [1.05, 0.99, 0.90],
    shadeMul: [0.40, 0.52, 0.66],
    bounce: [0.12, 0.09, 0.05],
    fog: [0.00020, 0.00006, 1 / 36, 0.84],
    fogDesat: 0.17,
    night: 0.0,
  },
  {
    h: 16.0,
    skyTop: '#2c71ba',
    skyMid: '#6eaadd',
    horizon: '#cbe0f2',
    horizonSun: '#fae0b8',
    sunTint: [1.06, 0.96, 0.83],
    sunColor: [1.08, 0.93, 0.75],
    shadeMul: [0.38, 0.49, 0.64],
    bounce: [0.12, 0.08, 0.04],
    fog: [0.00024, 0.00008, 1 / 38, 0.88],
    fogDesat: 0.16,
    night: 0.0,
  },
  {
    h: 17.35,
    skyTop: '#264d87',
    skyMid: '#c48367',
    horizon: '#e6b181',
    horizonSun: '#ffd182',
    sunTint: [1.20, 0.83, 0.53],
    sunColor: [1.25, 0.80, 0.46],
    shadeMul: [0.33, 0.41, 0.61],
    bounce: [0.12, 0.07, 0.03],
    fog: [0.00029, 0.00009, 1 / 36, 0.90],
    fogDesat: 0.15,
    night: 0.12,
  },
  {
    h: 18.2,
    skyTop: '#1b3161',
    skyMid: '#77536c',
    horizon: '#be7c6b',
    horizonSun: '#f5a167',
    sunTint: [0.85, 0.58, 0.46],
    sunColor: [1.10, 0.62, 0.36],
    shadeMul: [0.24, 0.29, 0.49],
    bounce: [0.08, 0.05, 0.03],
    fog: [0.00033, 0.00010, 1 / 38, 0.90],
    fogDesat: 0.14,
    night: 0.55,
  },
  {
    h: 19.2,
    skyTop: '#0d1933',
    skyMid: '#1b2f57',
    horizon: '#2d416a',
    horizonSun: '#45517a',
    sunTint: [0.30, 0.36, 0.55],
    sunColor: [0.42, 0.48, 0.68],
    shadeMul: [0.15, 0.21, 0.36],
    bounce: [0.04, 0.04, 0.06],
    fog: [0.00037, 0.00012, 1 / 42, 0.88],
    fogDesat: 0.14,
    night: 0.92,
  },
  {
    h: 21.0,
    skyTop: '#091225',
    skyMid: '#122242',
    horizon: '#1b3158',
    horizonSun: '#213a66',
    sunTint: [0.24, 0.31, 0.50],
    sunColor: [0.35, 0.44, 0.65],
    shadeMul: [0.13, 0.19, 0.33],
    bounce: [0.03, 0.03, 0.05],
    fog: [0.00038, 0.00012, 1 / 42, 0.88],
    fogDesat: 0.14,
    night: 1.0,
  },
  {
    h: 24.0,
    skyTop: '#091225',
    skyMid: '#122242',
    horizon: '#1b3158',
    horizonSun: '#213a66',
    sunTint: [0.24, 0.31, 0.50],
    sunColor: [0.35, 0.44, 0.65],
    shadeMul: [0.13, 0.19, 0.33],
    bounce: [0.03, 0.03, 0.05],
    fog: [0.00038, 0.00012, 1 / 42, 0.88],
    fogDesat: 0.14,
    night: 1.0,
  },
];

const cA = new THREE.Color();
const cB = new THREE.Color();

function lerpHex(out, hexA, hexB, t) {
  cA.set(hexA);
  cB.set(hexB);
  out.copy(cA).lerp(cB, t);
}

function lerpRGB(out, a, b, t) {
  out.setRGB(
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
    THREE.LinearSRGBColorSpace
  );
}

/**
 * Computes sun direction for Kolkata (22.5 deg N, clear autumn/winter season
 * declination -12 deg) so morning sun rises ESE and afternoon sun drops WSW.
 */
function computeKolkataSunDir(hour, outVec) {
  const lat = THREE.MathUtils.degToRad(22.5);
  const decl = THREE.MathUtils.degToRad(-12.0);
  const solarAngle = ((hour - 12.0) / 12.0) * Math.PI;

  const sinAlt = Math.sin(lat) * Math.sin(decl) + Math.cos(lat) * Math.cos(decl) * Math.cos(solarAngle);
  const alt = Math.asin(THREE.MathUtils.clamp(sinAlt, -0.99, 0.99));

  // If sun is below horizon (night), use high moonlight elevation for subtle campus night shadows
  if (alt < 0.06) {
    outVec.set(-0.35, 0.65, 0.45).normalize();
    return;
  }

  const cosAlt = Math.max(0.05, Math.cos(alt));
  const sinAz = -Math.sin(solarAngle) * Math.cos(decl) / cosAlt;
  const cosAz = (Math.sin(decl) - Math.sin(lat) * Math.sin(alt)) / (Math.cos(lat) * cosAlt);

  // World axes: +x east, +z south, +y up
  // Azimuth 0 = north (-z), +pi/2 = east (+x), pi = south (+z), -pi/2 = west (-x)
  outVec.set(
    cosAlt * sinAz,
    Math.sin(alt),
    -cosAlt * cosAz
  ).normalize();
}

export function applyTimeOfDay(hour, sharedUniforms, rainAmount = 0) {
  const h = ((hour % 24) + 24) % 24;
  let k0 = KEYS[0];
  let k1 = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length - 1; i++) {
    if (h >= KEYS[i].h && h <= KEYS[i + 1].h) {
      k0 = KEYS[i];
      k1 = KEYS[i + 1];
      break;
    }
  }
  const span = Math.max(0.001, k1.h - k0.h);
  const t = THREE.MathUtils.clamp((h - k0.h) / span, 0, 1);

  computeKolkataSunDir(h, sharedUniforms.uSunDir.value);
  lerpHex(sharedUniforms.uSkyTop.value, k0.skyTop, k1.skyTop, t);
  lerpHex(sharedUniforms.uSkyMid.value, k0.skyMid, k1.skyMid, t);
  lerpHex(sharedUniforms.uHorizon.value, k0.horizon, k1.horizon, t);
  lerpHex(sharedUniforms.uHorizonSun.value, k0.horizonSun, k1.horizonSun, t);

  lerpRGB(sharedUniforms.uSunTint.value, k0.sunTint, k1.sunTint, t);
  lerpRGB(sharedUniforms.uSunColor.value, k0.sunColor, k1.sunColor, t);
  lerpRGB(sharedUniforms.uShadeMul.value, k0.shadeMul, k1.shadeMul, t);
  lerpRGB(sharedUniforms.uBounce.value, k0.bounce, k1.bounce, t);

  sharedUniforms.uFog.value.set(
    k0.fog[0] + (k1.fog[0] - k0.fog[0]) * t,
    k0.fog[1] + (k1.fog[1] - k0.fog[1]) * t,
    k0.fog[2] + (k1.fog[2] - k0.fog[2]) * t,
    k0.fog[3] + (k1.fog[3] - k0.fog[3]) * t
  );
  sharedUniforms.uFogDesat.value = k0.fogDesat + (k1.fogDesat - k0.fogDesat) * t;
  const night = k0.night + (k1.night - k0.night) * t;
  sharedUniforms.uNight.value = night;

  const r = THREE.MathUtils.clamp(rainAmount, 0, 1);
  if (sharedUniforms.uRain) sharedUniforms.uRain.value = r;
  if (r > 0.001) {
    const dayScale = 1.0 - 0.72 * night;
    cA.set('#223244').multiplyScalar(dayScale);
    sharedUniforms.uSkyTop.value.lerp(cA, r * 0.88);
    cA.set('#3d4e62').multiplyScalar(dayScale);
    sharedUniforms.uSkyMid.value.lerp(cA, r * 0.88);
    cA.set('#6d7c8c').multiplyScalar(dayScale);
    sharedUniforms.uHorizon.value.lerp(cA, r * 0.88);
    cA.set('#7a8999').multiplyScalar(dayScale);
    sharedUniforms.uHorizonSun.value.lerp(cA, r * 0.90);

    cB.setRGB(0.56 * dayScale + 0.12, 0.64 * dayScale + 0.14, 0.74 * dayScale + 0.16, THREE.LinearSRGBColorSpace);
    sharedUniforms.uSunTint.value.lerp(cB, r * 0.85);
    cB.setRGB(0.48 * dayScale + 0.12, 0.56 * dayScale + 0.14, 0.68 * dayScale + 0.16, THREE.LinearSRGBColorSpace);
    sharedUniforms.uSunColor.value.lerp(cB, r * 0.86);
    cB.setRGB(0.38 * dayScale + 0.07, 0.44 * dayScale + 0.09, 0.54 * dayScale + 0.13, THREE.LinearSRGBColorSpace);
    sharedUniforms.uShadeMul.value.lerp(cB, r * 0.80);

    sharedUniforms.uFog.value.x = THREE.MathUtils.lerp(sharedUniforms.uFog.value.x, 0.00175, r);
    sharedUniforms.uFog.value.y = THREE.MathUtils.lerp(sharedUniforms.uFog.value.y, 0.00036, r);
    sharedUniforms.uFog.value.w = THREE.MathUtils.lerp(sharedUniforms.uFog.value.w, 0.94, r);
    sharedUniforms.uFogDesat.value = THREE.MathUtils.lerp(sharedUniforms.uFogDesat.value, 0.32, r);
  }
}

export function formatHour(hour) {
  const h24 = Math.floor(((hour % 24) + 24) % 24);
  const mins = Math.round((hour - Math.floor(hour)) * 60) % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(mins).padStart(2, '0')} ${suffix}`;
}
