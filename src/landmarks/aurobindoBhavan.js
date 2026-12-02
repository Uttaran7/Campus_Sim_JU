import * as THREE from 'three';
import { createSimpleToonMaterial } from '../shaders/simpleToon.glsl.js';
import { LIGHTING_GLSL, LIGHTING_UNIFORM_DECLS } from '../shaders/lighting.glsl.js';

const CREAM_BASE = '#e9d4aa';
const CREAM_MID = '#f0dfc0';
const CREAM_TOP = '#f7ead0';
const MAROON = '#7d2f27';
const MAROON_DARK = '#61211b';
const SHUTTER_SAGE = '#9cb0a3';
const VERANDAH_DEEP = '#4e3f33';
const IRON_DARK = '#252a2d';
const HEDGE_GREEN = '#497b36';
const PAVING_WARM = '#bfb5a2';

function createLocalBuilder(cx, cz, angleRad) {
  const buf = { pos: [], norm: [], col: [], em: [], idx: [] };
  const rootMat = new THREE.Matrix4().makeRotationY(-angleRad).setPosition(cx, 0, cz);

  function addMeshGeo(geo, localMat, colorHex, emissive = 0) {
    const worldMat = new THREE.Matrix4().multiplyMatrices(rootMat, localMat);
    geo.applyMatrix4(worldMat);
    const p = geo.attributes.position.array;
    const n = geo.attributes.normal.array;
    const idx = geo.index ? geo.index.array : null;
    const c = new THREE.Color(colorHex);
    const base = buf.pos.length / 3;
    const count = p.length / 3;

    for (let i = 0; i < count; i++) {
      buf.pos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      buf.norm.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]);
      buf.col.push(c.r, c.g, c.b);
      buf.em.push(emissive);
    }
    if (idx) {
      for (let i = 0; i < idx.length; i++) buf.idx.push(base + idx[i]);
    } else {
      for (let i = 0; i < count; i++) buf.idx.push(base + i);
    }
    geo.dispose();
  }

  function box(u, y, v, su, sy, sv, col, rotY = 0, rotX = 0, emissive = 0) {
    const g = new THREE.BoxGeometry(su, sy, sv);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rotX, rotY, 0)).setPosition(u, y, v);
    addMeshGeo(g, m, col, emissive);
  }

  function cyl(u, y, v, rt, rb, h, segs, col) {
    const g = new THREE.CylinderGeometry(rt, rb, h, segs);
    const m = new THREE.Matrix4().makeTranslation(u, y, v);
    addMeshGeo(g, m, col, 0);
  }

  function pyramidRoof(u, baseY, v, w, h, d, col) {
    // 4-sided hipped pyramidal roof using ConeGeometry(r, h, 4) rotated 45 deg
    const g = new THREE.ConeGeometry(Math.SQRT1_2, h, 4);
    const m = new THREE.Matrix4()
      .makeRotationY(Math.PI * 0.25)
      .premultiply(new THREE.Matrix4().makeScale(w, 1, d))
      .setPosition(u, baseY + h * 0.5, v);
    addMeshGeo(g, m, col, 0);
  }

  function archHeader(u, yBase, v, spanW, thickD, height, col) {
    // Stylized 5-segment maroon/cream arch surround bridging a colonnade bay
    const segs = 6;
    const rInner = spanW * 0.42;
    const rOuter = spanW * 0.50;
    const shape = new THREE.Shape();
    shape.moveTo(-rOuter, 0);
    shape.lineTo(-rOuter, height);
    shape.lineTo(rOuter, height);
    shape.lineTo(rOuter, 0);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI;
      shape.lineTo(Math.cos(a) * rInner, Math.sin(a) * rInner);
    }
    shape.closePath();

    const g = new THREE.ExtrudeGeometry(shape, { depth: thickD, bevelEnabled: false });
    g.translate(0, 0, -thickD * 0.5);
    const m = new THREE.Matrix4().makeTranslation(u, yBase, v);
    addMeshGeo(g, m, col, 0);
  }

  function finalize() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
    geo.setAttribute('aColor', new THREE.Float32BufferAttribute(buf.col, 3));
    geo.setAttribute('aEmissive', new THREE.Float32BufferAttribute(buf.em, 1));
    geo.setIndex(buf.idx);
    geo.computeBoundingSphere();
    return geo;
  }

  return { box, cyl, pyramidRoof, archHeader, rootMat, finalize };
}

function createSignboardMesh(cx, cz, angleRad, sharedUniforms) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = '#f4ebd4';
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = '#7d2f27';
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = '#2d1c19';
  ctx.textAlign = 'center';
  ctx.font = 'bold 34px Georgia, "Noto Serif Bengali", serif';
  ctx.fillText('অরবিন্দ ভবন', 256, 52);
  ctx.font = 'bold 28px Georgia, serif';
  ctx.fillText('AUROBINDO BHAVAN', 256, 95);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const uniforms = Object.assign(
    THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    sharedUniforms,
    { uSignTex: { value: tex } }
  );

  const mat = new THREE.ShaderMaterial({
    lights: true,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      ${LIGHTING_UNIFORM_DECLS}
      ${LIGHTING_GLSL}
      uniform sampler2D uSignTex;
      varying vec2 vUv;
      varying vec3 vWorldPos;
      varying vec3 vWorldNormal;
      void main() {
        vec3 albedo = texture2D(uSignTex, vUv).rgb;
        vec3 lit = twoTone(albedo, normalize(vWorldNormal), 1.0);
        vec3 finalCol = applyFog(lit, vWorldPos);
        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  // Signboard hangs above central portico drive-through bay facing north (-v)
  const geo = new THREE.PlaneGeometry(5.6, 1.15);
  // Plane defaults facing +Z; flip 180 deg to face -v (north)
  geo.rotateY(Math.PI);
  const rootMat = new THREE.Matrix4()
    .makeRotationY(-angleRad)
    .setPosition(cx, 0, cz);
  const localMat = new THREE.Matrix4().makeTranslation(10.6, 4.92, -13.95);
  geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(rootMat, localMat));

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'AurobindoSignboard';
  return mesh;
}

/**
 * Hand-modelled Aurobindo Bhavan grounded directly in Wikimedia Commons photos
 * (auro_0..auro_3.jpg) and OSM way 119068224 (4.28, 102.86, angle -19.59 deg).
 * Strictly <= 20k triangles and 2 draw calls.
 */
export function buildAurobindoBhavan(sharedUniforms) {
  const cx = 4.28;
  const cz = 102.86;
  const angleRad = -0.3419; // -19.59 deg matching OSM way 119068224

  const b = createLocalBuilder(cx, cz, angleRad);

  // 1. Main 3-storey longitudinal core (recessed behind front & back verandahs)
  // Core sits from u = -36..+48, v = -1.6..+8.2, height = 12.6m
  b.box(6.0, 0.28, 3.3, 86.0, 0.56, 15.8, MAROON_DARK); // maroon plinth base
  b.box(6.0, 6.45, 3.3, 84.0, 12.1, 9.8, VERANDAH_DEEP); // deep verandah recessed interior

  // Rear / verandah sage louvered shutters & warm lit corridor windows
  for (let u = -32; u <= 42; u += 4.5) {
    for (const fy of [1.85, 6.05, 10.15]) {
      const isLit = (Math.abs(Math.round(u)) % 2 === 1) ? 0.65 : 0.0;
      b.box(u, fy, -1.65, 1.45, 2.25, 0.16, SHUTTER_SAGE, 0, 0, isLit);
      b.box(u, fy + 1.2, -1.62, 1.65, 0.16, 0.22, MAROON);
      b.box(u, fy, 8.25, 1.45, 2.25, 0.16, SHUTTER_SAGE, 0, 0, isLit * 0.5);
    }
  }

  // Main floor slabs & bold maroon horizontal stringcourses spanning full 86m length
  for (const [sy, h, col] of [
    [4.22, 0.26, MAROON],
    [4.44, 0.20, CREAM_MID],
    [8.38, 0.26, MAROON],
    [8.60, 0.20, CREAM_TOP],
    [12.38, 0.34, MAROON],
    [12.72, 0.28, CREAM_TOP],
    [13.38, 0.16, MAROON],
  ]) {
    b.box(6.0, sy, 3.3, 86.4, h, 16.0, col);
  }
  // Roof slab cap
  b.box(6.0, 12.6, 3.3, 84.5, 0.3, 14.5, '#8a6f59');

  // 2. North (-v = -4.2) and South (+v = +10.8) triple-storey colonnaded verandahs
  for (const faceV of [-4.2, 10.8]) {
    const outSign = faceV < 0 ? -1 : 1;
    // Skip central portico gap on north face (u = +3.5..+17.5)
    for (let u = -29.0; u <= 43.0; u += 4.5) {
      if (faceV < 0 && u >= 3.5 && u <= 17.5) continue;

      // Ground floor arched arcade piers + semi-circular maroon arch hoods
      b.box(u, 2.1, faceV, 0.68, 4.1, 0.72, CREAM_BASE);
      b.box(u, 0.35, faceV, 0.78, 0.55, 0.82, MAROON);
      b.box(u, 3.35, faceV, 0.76, 0.22, 0.80, MAROON);
      if (u + 4.5 <= 43.5 && !(faceV < 0 && u + 4.5 >= 3.5 && u <= 17.5)) {
        b.archHeader(u + 2.25, 2.55, faceV, 4.2, 0.55, 1.55, CREAM_MID);
        b.box(u + 2.25, 3.92, faceV + outSign * 0.14, 4.35, 0.16, 0.20, MAROON);
      }

      // 2nd floor Tuscan/Doric round columns + balustrade
      b.cyl(u, 6.4, faceV, 0.24, 0.28, 3.6, 10, CREAM_MID);
      b.box(u, 4.65, faceV, 0.62, 0.28, 0.62, MAROON);
      b.box(u, 8.10, faceV, 0.64, 0.26, 0.64, MAROON);

      // 3rd floor open colonnade square piers
      b.box(u, 10.45, faceV, 0.48, 3.65, 0.48, CREAM_TOP);
      b.box(u, 12.15, faceV, 0.58, 0.22, 0.58, MAROON);
    }

    // Balustrade rails & pierced balusters on 2nd & 3rd floor verandahs
    for (const balY of [4.85, 8.95]) {
      if (faceV < 0) {
        b.box(-13.0, balY + 0.35, faceV, 33.0, 0.12, 0.24, CREAM_TOP);
        b.box(31.0, balY + 0.35, faceV, 27.0, 0.12, 0.24, CREAM_TOP);
        for (let bu = -28.0; bu <= 42.5; bu += 1.5) {
          if (bu >= 3.5 && bu <= 17.5) continue;
          b.box(bu, balY, faceV, 0.18, 0.65, 0.18, CREAM_BASE);
        }
      } else {
        b.box(6.0, balY + 0.35, faceV, 75.0, 0.12, 0.24, CREAM_TOP);
      }
    }
    // Top roof parapet balustrade
    b.box(6.0, 13.15, faceV, 78.0, 0.58, 0.26, CREAM_TOP);
  }

  // 3. Projecting Central Drive-Through Portico (u = +4.6 .. +16.6, v = -13.6 .. -4.2)
  const pu = 10.6;
  b.box(pu, 0.06, -9.2, 13.6, 0.12, 10.4, PAVING_WARM); // driveway floor pad
  // Portico corner & front paired pillars
  for (const su of [5.1, 6.2, 15.0, 16.1]) {
    for (const sv of [-13.2, -8.8, -4.6]) {
      b.box(su, 2.2, sv, 0.68, 4.3, 0.68, CREAM_BASE);
      b.box(su, 0.42, sv, 0.78, 0.72, 0.78, MAROON);
      b.box(su, 4.05, sv, 0.76, 0.24, 0.76, MAROON);
    }
  }
  // Portico 1st-floor cornice & 2nd-floor enclosure (v = -13.5 .. -4.2, y = 4.35 .. 9.1)
  b.box(pu, 4.45, -8.9, 12.6, 0.38, 9.8, MAROON);
  b.box(pu, 4.72, -8.9, 12.8, 0.24, 10.0, CREAM_MID);
  b.box(pu, 6.85, -8.9, 12.0, 4.1, 9.2, CREAM_MID);

  // Portico 2nd floor front pilasters, 3 shuttered windows & sloped maroon chajja sunshades (auro_0.jpg)
  for (const wu of [7.1, 10.6, 14.1]) {
    const isLitPortico = wu === 10.6 ? 0.55 : 0.30;
    b.box(wu, 6.8, -13.52, 1.85, 2.35, 0.22, SHUTTER_SAGE, 0, 0, isLitPortico);
    b.box(wu, 6.8, -13.48, 2.02, 2.52, 0.14, CREAM_TOP);
    // Window cross-mullions
    b.box(wu, 6.8, -13.64, 0.08, 2.35, 0.06, CREAM_TOP);
    b.box(wu, 6.8, -13.64, 1.85, 0.08, 0.06, CREAM_TOP);
    // Projecting sloped chajja canopy above window
    b.box(wu, 8.15, -13.95, 2.45, 0.16, 0.88, MAROON, 0, 0.32);
    // Circular medallion plaque above chajja
    b.cyl(wu, 8.72, -13.56, 0.34, 0.34, 0.16, 10, MAROON);
  }
  for (const pilU of [5.0, 8.85, 12.35, 16.2]) {
    b.box(pilU, 6.85, -13.55, 0.55, 4.1, 0.35, CREAM_TOP);
    b.box(pilU, 5.15, -13.60, 0.65, 0.30, 0.42, MAROON);
    b.box(pilU, 8.60, -13.60, 0.65, 0.28, 0.42, MAROON);
  }
  // Portico side windows + chajjas
  for (const sideU of [4.55, 16.65]) {
    b.box(sideU, 6.8, -9.0, 0.22, 2.35, 2.4, SHUTTER_SAGE);
    b.box(sideU + (sideU < pu ? -0.42 : 0.42), 8.15, -9.0, 0.85, 0.16, 2.8, MAROON, 0, 0);
  }
  // Portico top cornice & balustrade crown
  b.box(pu, 9.05, -8.9, 12.8, 0.32, 10.0, MAROON);
  b.box(pu, 9.32, -8.9, 13.0, 0.24, 10.2, CREAM_TOP);
  b.box(pu, 9.85, -13.45, 12.4, 0.72, 0.30, CREAM_TOP);
  b.box(pu, 10.25, -13.45, 12.6, 0.16, 0.36, MAROON);

  // Flanking front entry steps beside portico
  for (const stepU of [1.8, 19.4]) {
    b.box(stepU, 0.15, -6.2, 4.2, 0.30, 2.8, CREAM_BASE);
    b.box(stepU, 0.35, -5.3, 4.2, 0.30, 1.4, MAROON);
  }

  // 4. Twin Square Corner Towers (West Wing + East Wing, rising to 17.8m with pyramidal maroon roofs & iron cresting)
  const towers = [
    { tu: -35.2, tv: -11.5, w: 9.2, d: 13.6 }, // West north-projecting tower (auro_1, auro_3)
    { tu: 49.4, tv: 3.3, w: 9.0, d: 14.2 },   // East corner tower
  ];
  for (const tw of towers) {
    // Tower body (3 floors + upper turret floor = 15.2m)
    b.box(tw.tu, 0.32, tw.tv, tw.w + 0.4, 0.64, tw.d + 0.4, MAROON_DARK);
    b.box(tw.tu, 7.6, tw.tv, tw.w, 15.2, tw.d, CREAM_MID);

    // Maroon horizontal stringcourses & dentil belt
    for (const ty of [4.25, 8.40, 12.35, 14.95]) {
      b.box(tw.tu, ty, tw.tv, tw.w + 0.55, 0.28, tw.d + 0.55, MAROON);
    }
    b.box(tw.tu, 15.22, tw.tv, tw.w + 0.75, 0.24, tw.d + 0.75, CREAM_TOP);

    // Tower shuttered windows on north, east, west faces
    for (const ty of [2.1, 6.2, 10.3, 13.6]) {
      const wh = ty > 12.5 ? 1.35 : 2.35;
      const ww = ty > 12.5 ? 1.25 : 1.55;
      b.box(tw.tu, ty, tw.tv - tw.d * 0.5 - 0.05, ww, wh, 0.16, SHUTTER_SAGE);
      b.box(tw.tu, ty + wh * 0.5 + 0.16, tw.tv - tw.d * 0.5 - 0.14, ww + 0.38, 0.18, 0.24, MAROON);

      b.box(tw.tu, ty, tw.tv + tw.d * 0.5 + 0.05, ww, wh, 0.16, SHUTTER_SAGE);
      const sideSign = tw.tu < 0 ? -1 : 1;
      b.box(tw.tu + sideSign * (tw.w * 0.5 + 0.05), ty, tw.tv - tw.d * 0.18, 0.16, wh, ww, SHUTTER_SAGE);
      b.box(tw.tu + sideSign * (tw.w * 0.5 + 0.05), ty + wh * 0.5 + 0.16, tw.tv - tw.d * 0.18, 0.24, 0.18, ww + 0.38, MAROON);
    }

    // Steep maroon-oxide pyramidal hipped roof + dark wrought-iron cresting crown (auro_3.jpg)
    b.pyramidRoof(tw.tu, 15.32, tw.tv, tw.w + 0.9, 2.55, tw.w + 0.9, MAROON);
    // Flat crest platform + iron railing posts at pyramid apex
    b.box(tw.tu, 17.85, tw.tv, 2.6, 0.18, 2.6, MAROON_DARK);
    for (const ix of [-1.2, 0, 1.2]) {
      for (const iz of [-1.2, 0, 1.2]) {
        if (ix === 0 && iz === 0) continue;
        b.box(tw.tu + ix, 18.42, tw.tv + iz, 0.08, 0.95, 0.08, IRON_DARK);
      }
    }
    b.box(tw.tu, 18.88, tw.tv, 2.5, 0.08, 0.08, IRON_DARK);
    b.box(tw.tu, 18.88, tw.tv - 1.2, 2.5, 0.08, 0.08, IRON_DARK);
    b.box(tw.tu, 18.88, tw.tv + 1.2, 2.5, 0.08, 0.08, IRON_DARK);
  }

  // 5. Rear South Wing (+v = +10.8 .. +18.8, u = +3.5 .. +17.9)
  b.box(10.7, 6.2, 14.8, 14.2, 12.4, 8.2, CREAM_MID);
  b.box(10.7, 12.4, 14.8, 14.6, 0.32, 8.6, MAROON);
  b.box(10.7, 8.4, 14.8, 14.5, 0.26, 8.5, MAROON);
  b.box(10.7, 4.2, 14.8, 14.5, 0.26, 8.5, MAROON);

  // 6. Clipped Front Hedges & Silver Flagpole (auro_0.jpg)
  b.box(-14.0, 0.45, -16.5, 22.0, 0.9, 1.3, HEDGE_GREEN);
  b.box(31.0, 0.45, -16.5, 22.0, 0.9, 1.3, HEDGE_GREEN);
  b.box(22.5, 0.35, -19.2, 1.6, 0.70, 1.6, CREAM_TOP);
  b.box(22.5, 0.12, -19.2, 2.2, 0.24, 2.2, MAROON);
  b.cyl(22.5, 6.5, -19.2, 0.05, 0.09, 12.4, 8, '#d4dad8');

  const mainGeo = b.finalize();
  const mainMesh = new THREE.Mesh(mainGeo, createSimpleToonMaterial(sharedUniforms, { useEmissive: true, verticalShade: true }));
  mainMesh.castShadow = true;
  mainMesh.receiveShadow = true;
  mainMesh.name = 'AurobindoBhavanHero';

  const signMesh = createSignboardMesh(cx, cz, angleRad, sharedUniforms);

  const group = new THREE.Group();
  group.name = 'Landmark_aurobindo_bhavan';
  group.add(mainMesh);
  group.add(signMesh);

  return {
    group,
    stats: {
      tris: mainGeo.index.count / 3 + 2,
      calls: 2,
    },
  };
}
