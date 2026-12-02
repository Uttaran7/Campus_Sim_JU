import * as THREE from 'three';
import { LIGHTING_GLSL, LIGHTING_UNIFORM_DECLS } from '../shaders/lighting.glsl.js';

export function computeOrientedFrame(outer) {
  let bestL = 0;
  let angleRad = 0;
  let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
  let sx = 0, sz = 0;

  for (let i = 0; i < outer.length; i++) {
    const [x1, z1] = outer[i];
    const [x2, z2] = outer[(i + 1) % outer.length];
    sx += x1;
    sz += z1;
    if (x1 < minX) minX = x1;
    if (x1 > maxX) maxX = x1;
    if (z1 < minZ) minZ = z1;
    if (z1 > maxZ) maxZ = z1;
    const l = Math.hypot(x2 - x1, z2 - z1);
    if (l > bestL) {
      bestL = l;
      angleRad = Math.atan2(z2 - z1, x2 - x1);
    }
  }

  const cx = sx / outer.length;
  const cz = sz / outer.length;
  const ca = Math.cos(angleRad);
  const sa = Math.sin(angleRad);
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (const [x, z] of outer) {
    const u = (x - cx) * ca + (z - cz) * sa;
    const v = -(x - cx) * sa + (z - cz) * ca;
    if (u < minU) minU = u;
    if (u > maxU) maxU = u;
    if (v < minV) minV = v;
    if (v > maxV) maxV = v;
  }
  return { cx, cz, angleRad, minU, maxU, minV, maxV, lenU: maxU - minU, lenV: maxV - minV };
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

function orientRingCCW(ring) {
  return signedAreaXZ(ring) < 0 ? ring : [...ring].reverse();
}

export function createLocalBuilder(cx, cz, angleRad, baseY = 0) {
  const buf = { pos: [], norm: [], col: [], em: [], idx: [] };
  const rootMat = new THREE.Matrix4().makeRotationY(-angleRad).setPosition(cx, baseY, cz);
  const invRootMat = new THREE.Matrix4().copy(rootMat).invert();
  const _nm = new THREE.Matrix3();
  const _n = new THREE.Vector3();

  function addMeshGeo(geo, localMat, colorHex, emissive = 0, useWorldDirect = false) {
    if (!useWorldDirect) {
      const worldMat = new THREE.Matrix4().multiplyMatrices(rootMat, localMat);
      geo.applyMatrix4(worldMat);
    } else {
      geo.applyMatrix4(localMat);
      if (baseY !== 0) geo.translate(0, baseY, 0);
    }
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

  function pushVert(x, y, z, nx, ny, nz, col, emVal) {
    buf.pos.push(x, y + baseY, z);
    buf.norm.push(nx, ny, nz);
    buf.col.push(col.r, col.g, col.b);
    buf.em.push(emVal);
  }

  function box(u, y, v, su, sy, sv, col, rotY = 0, rotX = 0, rotZ = 0, emissive = 0) {
    const g = new THREE.BoxGeometry(su, sy, sv);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rotX, rotY, rotZ, 'YXZ')).setPosition(u, y, v);
    addMeshGeo(g, m, col, emissive);
  }

  function cyl(u, y, v, rt, rb, h, segs, col, rotX = 0, rotY = 0, rotZ = 0, emissive = 0) {
    const g = new THREE.CylinderGeometry(rt, rb, h, segs);
    const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rotX, rotY, rotZ, 'YXZ')).setPosition(u, y, v);
    addMeshGeo(g, m, col, emissive);
  }

  function pyramidRoof(u, yBase, v, w, h, d, col) {
    const g = new THREE.ConeGeometry(Math.SQRT1_2, h, 4);
    const m = new THREE.Matrix4()
      .makeRotationY(Math.PI * 0.25)
      .premultiply(new THREE.Matrix4().makeScale(w, 1, d))
      .setPosition(u, yBase + h * 0.5, v);
    addMeshGeo(g, m, col, 0);
  }

  function gableRoof(u, yBase, v, spanU, height, spanV, col, ridgeAlongU = true) {
    // Triangular prism extruded along U or V
    const shape = new THREE.Shape();
    const halfSpan = (ridgeAlongU ? spanV : spanU) * 0.5;
    const len = ridgeAlongU ? spanU : spanV;
    shape.moveTo(-halfSpan, 0);
    shape.lineTo(0, height);
    shape.lineTo(halfSpan, 0);
    shape.closePath();
    const g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false });
    g.translate(0, 0, -len * 0.5);
    const m = new THREE.Matrix4()
      .makeRotationY(ridgeAlongU ? Math.PI * 0.5 : 0)
      .setPosition(u, yBase, v);
    addMeshGeo(g, m, col, 0);
  }

  function archHeader(u, yBase, v, spanW, thickD, height, col) {
    const segs = 6;
    const rInner = spanW * 0.41;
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

  /**
   * Extrudes a world-space polygon ring [ [x, z], ... ] cleanly from y0 to y1
   * with outward wall normals + triangulated roof slab, keeping base silhouette exact.
   */
  function extrudeFootprint(outer, y0, y1, wallHex, roofHex, holes = []) {
    if (!outer || outer.length < 3) return;
    const ccwOuter = orientRingCCW(outer);
    const cwHoles = (holes || []).filter((h) => h && h.length >= 3).map((h) => (signedAreaXZ(h) > 0 ? h : [...h].reverse()));

    const contour2D = ccwOuter.map(([x, z]) => new THREE.Vector2(x, -z));
    const holes2D = cwHoles.map((h) => h.map(([x, z]) => new THREE.Vector2(x, -z)));
    let tris;
    try {
      tris = THREE.ShapeUtils.triangulateShape(contour2D, holes2D);
    } catch {
      return;
    }

    const wc = new THREE.Color(wallHex);
    const rc = new THREE.Color(roofHex || wallHex);

    const rings = [ccwOuter, ...cwHoles];
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        const [x0, z0] = ring[i];
        const [x1, z1] = ring[(i + 1) % ring.length];
        const dx = x1 - x0;
        const dz = z1 - z0;
        const l = Math.hypot(dx, dz);
        if (l < 0.05) continue;
        const nx = -dz / l;
        const nz = dx / l;
        const bIdx = buf.pos.length / 3;
        pushVert(x0, y0, z0, nx, 0, nz, wc, 0);
        pushVert(x1, y0, z1, nx, 0, nz, wc, 0);
        pushVert(x1, y1, z1, nx, 0, nz, wc, 0);
        pushVert(x0, y1, z0, nx, 0, nz, wc, 0);
        buf.idx.push(bIdx, bIdx + 1, bIdx + 2, bIdx, bIdx + 2, bIdx + 3);
      }
    }

    const allPts = [...ccwOuter, ...cwHoles.flat()];
    const rBase = buf.pos.length / 3;
    for (const [x, z] of allPts) {
      pushVert(x, y1, z, 0, 1, 0, rc, 0);
    }
    for (const [ia, ib, ic] of tris) {
      const pA = allPts[ia];
      const pB = allPts[ib];
      const pC = allPts[ic];
      const ny = (pB[1] - pA[1]) * (pC[0] - pA[0]) - (pB[0] - pA[0]) * (pC[1] - pA[1]);
      if (ny >= 0) buf.idx.push(rBase + ia, rBase + ib, rBase + ic);
      else buf.idx.push(rBase + ia, rBase + ic, rBase + ib);
    }
  }

  function worldToLocal(wx, wz) {
    const v = new THREE.Vector3(wx, 0, wz).applyMatrix4(invRootMat);
    return [v.x, v.z];
  }

  function localToWorld(u, v) {
    const p = new THREE.Vector3(u, 0, v).applyMatrix4(rootMat);
    return [p.x, p.z];
  }

  function addWorldBox(wx, y, wz, sx, sy, sz, rotY, col, emissive = 0) {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    const m = new THREE.Matrix4().makeRotationY(rotY).setPosition(wx, y, wz);
    _nm.setFromMatrix4(m);
    addMeshGeo(g, m, col, emissive, true);
  }

  /**
   * Iterates every outward edge of the CCW polygon outer ring and provides a helper
   * put(uAlong, y, outDist, su, sy, sd, col, em) that aligns flush to that exact wall.
   */
  function forEachWallEdge(outer, minLen, fn) {
    const ccw = orientRingCCW(outer);
    for (let i = 0; i < ccw.length; i++) {
      const [x0, z0] = ccw[i];
      const [x1, z1] = ccw[(i + 1) % ccw.length];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const len = Math.hypot(dx, dz);
      if (len < minLen) continue;
      const tx = dx / len;
      const tz = dz / len;
      const nx = -tz;
      const nz = tx;
      const edgeYaw = Math.atan2(nx, nz);
      const put = (uAlong, y, outDist, su, sy, sd, col, emissive = 0) => {
        const wx = x0 + tx * uAlong + nx * outDist;
        const wz = z0 + tz * uAlong + nz * outDist;
        addWorldBox(wx, y, wz, su, sy, sd, edgeYaw, col, emissive);
      };
      fn({ x0, z0, x1, z1, mx: (x0 + x1) * 0.5, mz: (z0 + z1) * 0.5, tx, tz, nx, nz, len, edgeYaw, put });
    }
  }

  function finalizeGeometry() {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
    geo.setAttribute('aColor', new THREE.Float32BufferAttribute(buf.col, 3));
    geo.setAttribute('aEmissive', new THREE.Float32BufferAttribute(buf.em, 1));
    geo.setIndex(buf.idx);
    geo.computeBoundingSphere();
    return geo;
  }

  return {
    box,
    cyl,
    pyramidRoof,
    gableRoof,
    archHeader,
    extrudeFootprint,
    worldToLocal,
    localToWorld,
    addWorldBox,
    forEachWallEdge,
    finalizeGeometry,
    rootMat,
  };
}

export function createBilingualSign({
  bengali,
  english,
  width = 4.6,
  height = 1.05,
  cx,
  cy,
  cz,
  angleRad = 0,
  u = 0,
  y = 4.2,
  v = 0,
  flipSign = false,
  sharedUniforms,
  bg = '#f4ebd4',
  border = '#7d2f27',
  ink = '#2b1b18',
}) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 512, 128);
  ctx.strokeStyle = border;
  ctx.lineWidth = 10;
  ctx.strokeRect(8, 8, 496, 112);

  ctx.fillStyle = ink;
  ctx.textAlign = 'center';
  ctx.font = 'bold 33px Georgia, "Noto Serif Bengali", serif';
  ctx.fillText(bengali, 256, 52);
  ctx.font = 'bold 25px Georgia, system-ui, serif';
  ctx.fillText(english, 256, 95);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;

  const uniforms = Object.assign(
    THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    sharedUniforms,
    { uSignTex: { value: tex } }
  );

  const mat = new THREE.ShaderMaterial({
    lights: true,
    side: THREE.DoubleSide,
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
        vec3 nrm = gl_FrontFacing ? normalize(vWorldNormal) : -normalize(vWorldNormal);
        vec3 lit = twoTone(albedo, nrm, 1.0);
        vec3 finalCol = applyFog(lit, vWorldPos);
        gl_FragColor = vec4(finalCol, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const geo = new THREE.PlaneGeometry(width, height);
  if (flipSign) geo.rotateY(Math.PI);
  const rootMat = new THREE.Matrix4().makeRotationY(-angleRad).setPosition(cx, cy || 0, cz);
  const localMat = new THREE.Matrix4().makeTranslation(u, y, v);
  geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(rootMat, localMat));

  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = `Sign_${english.replace(/\s+/g, '_')}`;
  return mesh;
}
