import * as THREE from 'three';
import { createFacadeMaterial } from '../shaders/facade.glsl.js';

function signedAreaXZ(ring) {
  let a = 0;
  for (let i = 0; i < ring.length; i++) {
    const [x1, z1] = ring[i];
    const [x2, z2] = ring[(i + 1) % ring.length];
    a += x1 * z2 - x2 * z1;
  }
  return 0.5 * a;
}

function orientRingForExtrude(ring, wantCCW_UV) {
  const isCCW_UV = signedAreaXZ(ring) < 0;
  return isCCW_UV === wantCCW_UV ? ring : [...ring].reverse();
}

function hashId(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function createBuffers() {
  return {
    pos: [],
    norm: [],
    wallBottom: [],
    wallTop: [],
    trim: [],
    glass: [],
    params: [],
    span: [],
    edgeDist: [],
    idx: [],
  };
}

function pushVertex(buf, x, y, z, nx, ny, nz, wb, wt, tr, gl, p4, baseY, h, winRatioY, styleFlag, edgeDist) {
  buf.pos.push(x, y, z);
  buf.norm.push(nx, ny, nz);
  buf.wallBottom.push(wb.r, wb.g, wb.b);
  buf.wallTop.push(wt.r, wt.g, wt.b);
  buf.trim.push(tr.r, tr.g, tr.b);
  buf.glass.push(gl.r, gl.g, gl.b);
  buf.params.push(p4[0], p4[1], p4[2], p4[3]);
  buf.span.push(baseY, h, winRatioY, styleFlag);
  buf.edgeDist.push(edgeDist);
}

function appendRooftopBox(buf, cx, baseY, cz, sx, sy, sz, wb, wt, tr, gl, partType) {
  const box = new THREE.BoxGeometry(sx, sy, sz);
  box.translate(cx, baseY + sy * 0.5, cz);
  const pos = box.attributes.position.array;
  const norm = box.attributes.normal.array;
  const idx = box.index.array;
  const base = buf.pos.length / 3;
  const p4 = [3.0, 1.0, 2.0, partType];

  for (let i = 0; i < pos.length / 3; i++) {
    pushVertex(buf, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], norm[i * 3], norm[i * 3 + 1], norm[i * 3 + 2], wb, wt, tr, gl, p4, baseY, sy, 0.4, 0.0, 0);
  }
  for (let i = 0; i < idx.length; i++) buf.idx.push(base + idx[i]);
  box.dispose();
}

function appendBuildingToBuffers(buf, b, style) {
  if (!b.outer || b.outer.length < 3) return;

  const ccwOuter = orientRingForExtrude(b.outer, true);
  const cwHoles = (b.holes || [])
    .filter((h) => h && h.length >= 3)
    .map((h) => orientRingForExtrude(h, false));

  const contour2D = ccwOuter.map(([x, z]) => new THREE.Vector2(x, -z));
  const holes2D = cwHoles.map((h) => h.map(([x, z]) => new THREE.Vector2(x, -z)));

  let roofTris;
  try {
    roofTris = THREE.ShapeUtils.triangulateShape(contour2D, holes2D);
  } catch {
    return;
  }
  if (!roofTris || roofTris.length === 0) return;

  const wb = new THREE.Color(style.wallBottom);
  const wt = new THREE.Color(style.wallTop);
  const tr = new THREE.Color(style.trim);
  const gl = new THREE.Color(style.glass);
  const roofCol = new THREE.Color(style.roof);

  const jitter = ((hashId(b.id) % 100) / 100 - 0.5) * 0.06;
  wb.offsetHSL(0, 0, jitter * 0.5);
  wt.offsetHSL(0, 0, jitter * 0.5);

  const baseY = b.padY + (b.minY || 0) - 0.15;
  const height = Math.max(2.6, b.height) + 0.15;
  const topY = baseY + height;
  const isHipped = b.roofShape === 'hipped';
  const parapetH = isHipped ? 0.1 : 0.42;
  const roofSlabY = isHipped ? topY : topY - parapetH * 0.72;

  const floorH = style.floorHeight || 3.6;
  const winW = style.winWidth || 1.4;
  const winSpace = style.winSpacing || 3.2;
  const winRatioY = style.winRatioY || 0.5;
  const styleFlag = style.styleFlag || 0.0;

  // 1. Walls
  const rings = [ccwOuter, ...cwHoles];
  for (const ring of rings) {
    let runningDist = 0;
    const n = ring.length;
    for (let i = 0; i < n; i++) {
      const [x0, z0] = ring[i];
      const [x1, z1] = ring[(i + 1) % n];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const edgeLen = Math.hypot(dx, dz);
      if (edgeLen < 0.05) continue;

      const invLen = 1 / edgeLen;
      const nx = -dz * invLen;
      const nz = dx * invLen;

      const vStart = buf.pos.length / 3;
      const wallP4 = [floorH, winW, winSpace, 0.0];
      pushVertex(buf, x0, baseY, z0, nx, 0, nz, wb, wt, tr, gl, wallP4, baseY, height, winRatioY, styleFlag, runningDist);
      pushVertex(buf, x1, baseY, z1, nx, 0, nz, wb, wt, tr, gl, wallP4, baseY, height, winRatioY, styleFlag, runningDist + edgeLen);
      pushVertex(buf, x1, topY, z1, nx, 0, nz, wb, wt, tr, gl, wallP4, baseY, height, winRatioY, styleFlag, runningDist + edgeLen);
      pushVertex(buf, x0, topY, z0, nx, 0, nz, wb, wt, tr, gl, wallP4, baseY, height, winRatioY, styleFlag, runningDist);

      buf.idx.push(vStart, vStart + 1, vStart + 2, vStart, vStart + 2, vStart + 3);
      runningDist += edgeLen;
    }
  }

  // 2. Roof (pitched hip pyramid for Aahar Canteen, flat recessed slab otherwise)
  if (isHipped) {
    const ridgeY = topY + 2.2;
    const n = ccwOuter.length;
    const rP4 = [floorH, winW, winSpace, 1.0];
    for (let i = 0; i < n; i++) {
      const [x0, z0] = ccwOuter[i];
      const [x1, z1] = ccwOuter[(i + 1) % n];
      const ax = x1 - x0, az = z1 - z0;
      const bx = b.cx - x0, by = ridgeY - topY, bz = b.cz - z0;
      // Compute face normal pointing upward (+Y)
      let nx = 0 * bz - az * by;
      let ny = az * bx - ax * bz;
      let nz = ax * by - 0 * bx;
      const l = Math.hypot(nx, ny, nz) || 1;
      if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      nx /= l; ny /= l; nz /= l;

      const vStart = buf.pos.length / 3;
      pushVertex(buf, x0, topY, z0, nx, ny, nz, roofCol, roofCol, tr, gl, rP4, baseY, height, winRatioY, 0, 0);
      pushVertex(buf, x1, topY, z1, nx, ny, nz, roofCol, roofCol, tr, gl, rP4, baseY, height, winRatioY, 0, 0);
      pushVertex(buf, b.cx, ridgeY, b.cz, nx, ny, nz, roofCol, roofCol, tr, gl, rP4, baseY, height, winRatioY, 0, 0);
      if (az * bx - ax * bz >= 0) {
        buf.idx.push(vStart, vStart + 1, vStart + 2);
      } else {
        buf.idx.push(vStart, vStart + 2, vStart + 1);
      }
    }
  } else {
    const allPts = [...ccwOuter, ...cwHoles.flat()];
    const roofBaseIdx = buf.pos.length / 3;
    const roofP4 = [floorH, winW, winSpace, 1.0];

    for (const [x, z] of allPts) {
      pushVertex(buf, x, roofSlabY, z, 0, 1, 0, roofCol, roofCol, tr, gl, roofP4, baseY, height, winRatioY, 0, 0);
    }

    for (const [ia, ib, ic] of roofTris) {
      const pA = allPts[ia];
      const pB = allPts[ib];
      const pC = allPts[ic];
      const ny = (pB[1] - pA[1]) * (pC[0] - pA[0]) - (pB[0] - pA[0]) * (pC[1] - pA[1]);
      if (ny >= 0) buf.idx.push(roofBaseIdx + ia, roofBaseIdx + ib, roofBaseIdx + ic);
      else buf.idx.push(roofBaseIdx + ia, roofBaseIdx + ic, roofBaseIdx + ib);
    }

    // Top parapet coping rim
    const capW = 0.34;
    const paraP4 = [floorH, winW, winSpace, 2.0];
    for (let i = 0; i < ccwOuter.length; i++) {
      const [x0, z0] = ccwOuter[i];
      const [x1, z1] = ccwOuter[(i + 1) % ccwOuter.length];
      const dx = x1 - x0;
      const dz = z1 - z0;
      const edgeLen = Math.hypot(dx, dz);
      if (edgeLen < 0.2) continue;
      const inx = (dz / edgeLen) * capW;
      const inz = (-dx / edgeLen) * capW;
      const vStart = buf.pos.length / 3;

      pushVertex(buf, x0, topY, z0, 0, 1, 0, wb, wt, tr, gl, paraP4, baseY, height, winRatioY, 0, 0);
      pushVertex(buf, x1, topY, z1, 0, 1, 0, wb, wt, tr, gl, paraP4, baseY, height, winRatioY, 0, 0);
      pushVertex(buf, x1 + inx, topY, z1 + inz, 0, 1, 0, wb, wt, tr, gl, paraP4, baseY, height, winRatioY, 0, 0);
      pushVertex(buf, x0 + inx, topY, z0 + inz, 0, 1, 0, wb, wt, tr, gl, paraP4, baseY, height, winRatioY, 0, 0);

      const ax = buf.pos[vStart * 3], az = buf.pos[vStart * 3 + 2];
      const bx = buf.pos[(vStart + 1) * 3], bz = buf.pos[(vStart + 1) * 3 + 2];
      const cx = buf.pos[(vStart + 2) * 3], cz = buf.pos[(vStart + 2) * 3 + 2];
      const ny = (bz - az) * (cx - ax) - (bx - ax) * (cz - az);
      if (ny >= 0) buf.idx.push(vStart, vStart + 1, vStart + 2, vStart, vStart + 2, vStart + 3);
      else buf.idx.push(vStart, vStart + 2, vStart + 1, vStart, vStart + 3, vStart + 2);
    }

    // Authentic Kolkata rooftop penthouse / water tank detail on larger blocks
    if (height >= 8.0 && ccwOuter.length >= 4) {
      const hVal = hashId(b.id);
      if (hVal % 2 === 0) {
        appendRooftopBox(buf, b.cx + 1.5, roofSlabY, b.cz - 1.0, 4.2, 2.4, 3.6, wb, wt, tr, gl, 3.0);
        appendRooftopBox(buf, b.cx - 3.2, roofSlabY, b.cz + 1.8, 1.8, 1.9, 1.8, new THREE.Color('#273238'), new THREE.Color('#303d45'), tr, gl, 3.0);
      }
    }
  }
}

function createChunkGeometry(buf) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
  geo.setAttribute('aWallBottom', new THREE.Float32BufferAttribute(buf.wallBottom, 3));
  geo.setAttribute('aWallTop', new THREE.Float32BufferAttribute(buf.wallTop, 3));
  geo.setAttribute('aTrim', new THREE.Float32BufferAttribute(buf.trim, 3));
  geo.setAttribute('aGlass', new THREE.Float32BufferAttribute(buf.glass, 3));
  geo.setAttribute('aParams', new THREE.Float32BufferAttribute(buf.params, 4));
  geo.setAttribute('aBuildingSpan', new THREE.Float32BufferAttribute(buf.span, 4));
  geo.setAttribute('aEdgeDist', new THREE.Float32BufferAttribute(buf.edgeDist, 1));
  geo.setIndex(buf.idx);
  geo.computeBoundingSphere();
  return geo;
}

const HAND_MODELLED_IDS = new Set([
  'aurobindo_bhavan',
  'central_library',
  'teqip',
  'subarna_jayanti',
  'gandhi_bhavan',
  'blue_earth_workshop',
]);

export async function buildBuildingChunks(pack, sharedUniforms, onProgress, yieldFrame) {
  const facadeMat = createFacadeMaterial(sharedUniforms);
  const genericGroup = new THREE.Group();
  genericGroup.name = 'BuildingsChunked';
  const landmarkGroup = new THREE.Group();
  landmarkGroup.name = 'LandmarkPlaceholders';

  const CHUNK_SIZE = 250;
  const chunks = new Map();
  const landmarkBufs = new Map();

  const total = Math.max(1, pack.world.buildings.length);
  for (let i = 0; i < total; i++) {
    const b = pack.world.buildings[i];
    // Hand-modelled iconic JU buildings replace their procedural extrusions cleanly
    if (b.landmarkId && HAND_MODELLED_IDS.has(b.landmarkId)) continue;

    const style = pack.styles.archetypes[b.archetype] || pack.styles.archetypes.ju_campus_other;

    if (b.landmarkId) {
      let buf = landmarkBufs.get(b.landmarkId);
      if (!buf) {
        buf = createBuffers();
        landmarkBufs.set(b.landmarkId, buf);
      }
      appendBuildingToBuffers(buf, b, style);
    } else {
      const gx = Math.floor(b.cx / CHUNK_SIZE);
      const gz = Math.floor(b.cz / CHUNK_SIZE);
      const key = `${gx}_${gz}`;
      let buf = chunks.get(key);
      if (!buf) {
        buf = createBuffers();
        chunks.set(key, buf);
      }
      appendBuildingToBuffers(buf, b, style);
    }
  }

  for (const [key, buf] of chunks) {
    if (buf.idx.length === 0) continue;
    const mesh = new THREE.Mesh(createChunkGeometry(buf), facadeMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `BuildingChunk_${key}`;
    genericGroup.add(mesh);
  }

  for (const [landmarkId, buf] of landmarkBufs) {
    if (buf.idx.length === 0) continue;
    const mesh = new THREE.Mesh(createChunkGeometry(buf), facadeMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.name = `LandmarkPlaceholder_${landmarkId}`;
    landmarkGroup.add(mesh);
  }

  onProgress(1.0);
  await yieldFrame();

  return {
    genericGroup,
    landmarkGroup,
    facadeMat,
    chunkCount: chunks.size,
  };
}
