import * as THREE from 'three';

/**
 * Painted sky dome matching horizon fog seamlessly in every azimuth.
 */
export function createSkyDome(sharedUniforms) {
  const geo = new THREE.SphereGeometry(4200, 32, 20);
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
        vec3 sky = h < 0.20
          ? mix(hor, uSkyMid, smoothstep(0.0, 0.20, h))
          : mix(uSkyMid, uSkyTop, smoothstep(0.20, 0.85, h));

        float away = 0.5 - 0.5 * dot(normalize(d.xz + 1e-4), normalize(uSunDir.xz + 1e-4));
        sky *= 1.0 - 0.10 * away * smoothstep(0.0, 0.5, h);

        float c = max(dot(d, uSunDir), 0.0);
        sky += uSunColor * (0.24 * pow(c, 8.0) + 0.34 * pow(c, 64.0));
        sky += uSunColor * smoothstep(0.9993, 0.9996, c) * 2.2;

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
