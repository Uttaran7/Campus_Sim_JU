import * as THREE from 'three';

function createCloudPanoramaTexture() {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, w, h);

  // Deterministic PRNG for repeatable painterly Kolkata afternoon clouds
  let seed = 1955;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Paint soft cloud banks across mid-sky band (y in 0.25..0.72)
  for (let c = 0; c < 46; c++) {
    const cx = rand() * w;
    const cy = h * (0.28 + rand() * 0.44);
    const puffs = 5 + Math.floor(rand() * 7);
    const clusterRx = 32 + rand() * 64;
    const clusterRy = 10 + rand() * 18;

    for (let p = 0; p < puffs; p++) {
      const px = cx + (rand() - 0.5) * clusterRx * 1.4;
      const py = cy + (rand() - 0.5) * clusterRy * 1.3;
      const rx = 18 + rand() * 44;
      const ry = 8 + rand() * 18;
      const shade = 0.72 + rand() * 0.28; // G channel = cloud density, R = highlight factor

      for (const wrapX of [px - w, px, px + w]) {
        if (wrapX < -rx || wrapX > w + rx) continue;
        const grad = ctx.createRadialGradient(wrapX, py - ry * 0.22, 1, wrapX, py, Math.max(rx, ry));
        const val = Math.round(shade * 255);
        grad.addColorStop(0, `rgba(${val}, 255, 255, 0.34)`);
        grad.addColorStop(0.55, `rgba(${Math.max(150, val - 30)}, 235, 255, 0.16)`);
        grad.addColorStop(1, 'rgba(180, 220, 255, 0.0)');
        ctx.save();
        ctx.translate(wrapX, py);
        ctx.scale(1, ry / rx);
        ctx.translate(-wrapX, -py);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(wrapX, py, rx, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  return tex;
}

/**
 * Painted sky dome with seamless horizon gradient, painted cloud panorama,
 * sun halo/disc, and twilight/night stars.
 */
export function createSkyDome(sharedUniforms) {
  const cloudTex = createCloudPanoramaTexture();
  const geo = new THREE.SphereGeometry(4200, 36, 22);

  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uSunDir: sharedUniforms.uSunDir,
      uSunColor: sharedUniforms.uSunColor,
      uSkyTop: sharedUniforms.uSkyTop,
      uSkyMid: sharedUniforms.uSkyMid,
      uHorizon: sharedUniforms.uHorizon,
      uHorizonSun: sharedUniforms.uHorizonSun,
      uNight: sharedUniforms.uNight,
      uRain: sharedUniforms.uRain,
      uLightning: sharedUniforms.uLightning,
      uNoiseTex: sharedUniforms.uNoiseTex,
      uCloudTex: { value: cloudTex },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uSkyTop;
      uniform vec3 uSkyMid;
      uniform vec3 uHorizon;
      uniform vec3 uHorizonSun;
      uniform float uNight;
      uniform float uRain;
      uniform float uLightning;
      uniform sampler2D uNoiseTex;
      uniform sampler2D uCloudTex;
      varying vec3 vDir;

      vec3 horizonColor(vec3 dir) {
        vec2 d2 = normalize(vec2(dir.x, dir.z) + vec2(1e-5));
        vec2 s2 = normalize(vec2(uSunDir.x, uSunDir.z) + vec2(1e-5));
        float toSun = pow(max(dot(d2, s2), 0.0), 4.0);
        return mix(uHorizon, uHorizonSun, toSun);
      }

      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        vec3 hor = horizonColor(d);

        vec3 sky = h < 0.22
          ? mix(hor, uSkyMid, smoothstep(0.0, 0.22, h))
          : mix(uSkyMid, uSkyTop, smoothstep(0.22, 0.85, h));

        float away = 0.5 - 0.5 * dot(normalize(d.xz + 1e-4), normalize(uSunDir.xz + 1e-4));
        sky *= 1.0 - 0.12 * away * smoothstep(0.0, 0.5, h);

        // Single-read painted cumulus panorama (cloud shade = lightened sky, never grey; thick storm clouds under monsoon)
        float cloudCover = 0.0;
        if (h > 0.02) {
          float az = atan(d.z, d.x) / 6.2831853 + 0.5;
          float elev = 1.0 - clamp(h, 0.0, 0.85) / 0.85;
          vec4 cloudSample = texture2D(uCloudTex, vec2(az, elev));
          float cloudAlpha = clamp(cloudSample.a * (1.0 + 0.65 * uRain), 0.0, 1.0) * smoothstep(0.03, 0.16, h) * (1.0 - smoothstep(0.65, 0.92, h));
          cloudCover = cloudAlpha;
          vec3 cloudShade = mix(uSkyMid, vec3(0.95, 0.96, 1.0), 0.45 * (1.0 - 0.65 * uRain)) * (1.0 - 0.72 * uNight);
          vec3 stormUnder = mix(uSkyTop * 0.85, uSkyMid * 0.92, cloudSample.r);
          cloudShade = mix(cloudShade, stormUnder, uRain * 0.85);
          vec3 cloudLit = mix(cloudShade, uSunColor * (1.15 - 0.35 * uRain), cloudSample.r * (1.0 - 0.6 * uNight));
          float sunSide = 0.4 + 0.6 * max(dot(d, uSunDir), 0.0);
          vec3 cloudCol = mix(cloudShade, cloudLit, sunSide);
          sky = mix(sky, cloudCol, cloudAlpha * mix(0.78, 0.95, uRain));
        }

        // Subtle crisp circular stars at twilight and night (masked by rain clouds)
        if (uNight > 0.20 && uRain < 0.5 && h > 0.08) {
          vec2 gridPos = vec2(atan(d.z, d.x) * 85.0, asin(clamp(d.y, -1.0, 1.0)) * 85.0);
          vec2 cellId = floor(gridPos);
          vec2 cellLocal = fract(gridPos) - 0.5;
          vec3 rnd = texture2D(uNoiseTex, (cellId + 0.5) / 512.0).rgb;
          vec2 starOff = (rnd.gb - 0.5) * 0.45;
          float dist = length(cellLocal - starOff);
          float pinpoint = smoothstep(0.16, 0.03, dist) * step(0.965, rnd.r);
          float mask = smoothstep(0.08, 0.35, h) * smoothstep(0.20, 0.85, uNight) * (1.0 - uRain);
          sky += vec3(0.95, 0.92, 1.0) * pinpoint * mask * 1.8;
        }

        // Sun halo and HDR disc (softened behind clouds at night or during monsoon)
        float daySun = (1.0 - smoothstep(0.4, 0.9, uNight)) * (1.0 - 0.88 * uRain);
        float c = max(dot(d, uSunDir), 0.0);
        sky += uSunColor * daySun * (0.22 * pow(c, 8.0) + 0.36 * pow(c, 64.0));
        sky += uSunColor * daySun * smoothstep(0.9993, 0.9996, c) * 2.4;

        // Kalbaishakhi sheet lightning flash
        sky += vec3(0.76, 0.85, 1.0) * uLightning * (0.42 + 0.58 * cloudCover);

        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }
    `,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'SkyDome';
  mesh.frustumCulled = false;
  mesh.renderOrder = -100;
  return mesh;
}
