import * as THREE from 'three';

/**
 * Lightweight HDR post-processing pipeline:
 * - Renders scene into HalfFloat HDR target (MSAA when supported)
 * - Extracts bright pixels at 1/8 resolution, blurs into 1/16 and back
 * - Applies warm soft-shoulder tone curve, subtle glow, gentle vignette, and sRGB output
 * Bypassed cleanly on Low preset.
 */
export function createPostProcessor(renderer) {
  let width = 1;
  let height = 1;
  let enabled = true;

  const isWebGL2 = renderer.capabilities.isWebGL2;
  const hdrTarget = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    format: THREE.RGBAFormat,
    colorSpace: THREE.LinearSRGBColorSpace,
    depthBuffer: true,
    samples: isWebGL2 ? 4 : 0,
  });

  const bloomA = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  });

  const bloomB = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  });

  const quadGeo = new THREE.PlaneGeometry(2, 2);
  const orthoCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const extractScene = new THREE.Scene();
  const extractMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tSrc: { value: hdrTarget.texture },
      uThreshold: { value: 1.05 },
    },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tSrc;
      uniform float uThreshold;
      varying vec2 vUv;
      void main() {
        vec3 c = texture2D(tSrc, vUv).rgb;
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
        float w = max(0.0, lum - uThreshold) / max(lum, 1e-4);
        gl_FragColor = vec4(c * w, 1.0);
      }
    `,
  });
  extractScene.add(new THREE.Mesh(quadGeo, extractMat));

  const blurScene = new THREE.Scene();
  const blurMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tSrc: { value: null },
      uStep: { value: new THREE.Vector2() },
    },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tSrc;
      uniform vec2 uStep;
      varying vec2 vUv;
      void main() {
        vec3 sum = texture2D(tSrc, vUv).rgb * 0.227027;
        sum += texture2D(tSrc, vUv + uStep * 1.384615).rgb * 0.316216;
        sum += texture2D(tSrc, vUv - uStep * 1.384615).rgb * 0.316216;
        sum += texture2D(tSrc, vUv + uStep * 3.230769).rgb * 0.070270;
        sum += texture2D(tSrc, vUv - uStep * 3.230769).rgb * 0.070270;
        gl_FragColor = vec4(sum, 1.0);
      }
    `,
  });
  blurScene.add(new THREE.Mesh(quadGeo, blurMat));

  const compScene = new THREE.Scene();
  const compMat = new THREE.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tScene: { value: hdrTarget.texture },
      tBloom: { value: bloomA.texture },
      uBloomStrength: { value: 0.16 },
      uVignette: { value: 0.13 },
    },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform sampler2D tScene;
      uniform sampler2D tBloom;
      uniform float uBloomStrength;
      uniform float uVignette;
      varying vec2 vUv;

      // Soft warm shoulder tone curve: pales bright highlights gently toward white without posterizing
      vec3 softShoulder(vec3 x) {
        vec3 a = x * 1.06;
        return (a * (2.35 * a + 0.05)) / (a * (2.25 * a + 1.55) + 0.06);
      }

      void main() {
        vec3 hdr = texture2D(tScene, vUv).rgb;
        vec3 bloom = texture2D(tBloom, vUv).rgb;
        vec3 col = softShoulder(hdr + bloom * uBloomStrength);

        vec2 p = vUv - 0.5;
        float vig = 1.0 - dot(p, p) * uVignette * 2.1;
        col *= clamp(vig, 0.72, 1.0);

        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
        #include <colorspace_fragment>
      }
    `,
  });
  compScene.add(new THREE.Mesh(quadGeo, compMat));

  function setSize(pixelW, pixelH) {
    width = Math.max(8, Math.floor(pixelW));
    height = Math.max(8, Math.floor(pixelH));
    hdrTarget.setSize(width, height);
    bloomA.setSize(Math.max(4, Math.floor(width / 8)), Math.max(4, Math.floor(height / 8)));
    bloomB.setSize(Math.max(4, Math.floor(width / 16)), Math.max(4, Math.floor(height / 16)));
  }

  function setEnabled(flag) {
    enabled = Boolean(flag);
  }

  let lastSceneStats = { calls: 0, tris: 0 };

  function render(scene, camera) {
    if (!enabled) {
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      lastSceneStats.calls = renderer.info.render.calls;
      lastSceneStats.tris = renderer.info.render.triangles;
      return;
    }

    renderer.setRenderTarget(hdrTarget);
    renderer.render(scene, camera);
    lastSceneStats.calls = renderer.info.render.calls;
    lastSceneStats.tris = renderer.info.render.triangles;

    // 1/8 extract -> 1/16 H-blur -> 1/8 V-blur
    renderer.setRenderTarget(bloomA);
    renderer.render(extractScene, orthoCam);

    blurMat.uniforms.tSrc.value = bloomA.texture;
    blurMat.uniforms.uStep.value.set(1 / Math.max(1, bloomA.width), 0);
    renderer.setRenderTarget(bloomB);
    renderer.render(blurScene, orthoCam);

    blurMat.uniforms.tSrc.value = bloomB.texture;
    blurMat.uniforms.uStep.value.set(0, 1 / Math.max(1, bloomB.height));
    renderer.setRenderTarget(bloomA);
    renderer.render(blurScene, orthoCam);

    renderer.setRenderTarget(null);
    renderer.render(compScene, orthoCam);
  }

  return { setSize, setEnabled, render, getSceneStats: () => lastSceneStats };
}
