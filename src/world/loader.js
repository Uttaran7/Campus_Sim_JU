async function fetchWithProgress(url, expectedBytes, onBytes) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} loading ${url}`);
  }
  if (!res.body || typeof res.body.getReader !== 'function') {
    const buf = await res.arrayBuffer();
    onBytes(buf.byteLength);
    return new Uint8Array(buf);
  }

  const reader = res.body.getReader();
  const chunks = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    onBytes(loaded, expectedBytes);
  }
  const out = new Uint8Array(loaded);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

async function gunzipBytes(gzBytes) {
  if (typeof DecompressionStream !== 'function') {
    throw new Error('This browser lacks DecompressionStream("gzip") required for compact world loading.');
  }
  const stream = new Blob([gzBytes]).stream().pipeThrough(new DecompressionStream('gzip'));
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

function decodeHeightBinary(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const magic = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  if (magic !== 'JUHT') {
    throw new Error(`Invalid height binary header: ${magic}`);
  }
  const headerLen = view.getUint32(4, true);
  const headerJson = new TextDecoder().decode(bytes.subarray(8, 8 + headerLen));
  const meta = JSON.parse(headerJson);

  const grids = {};
  for (const g of meta.grids) {
    const start = bytes.byteOffset + g.offset;
    const arr = new Float32Array(bytes.buffer, start, g.count);
    grids[g.name] = {
      minX: g.minX,
      minZ: g.minZ,
      step: g.step,
      nx: g.nx,
      nz: g.nz,
      data: new Float32Array(arr), // copy aligned buffer
    };
  }
  return grids;
}

function decodeCompactWorld(compact) {
  const s = 0.1; // decimetres -> metres
  const decodeRing = (r) => r.map(([ix, iz]) => [ix * s, iz * s]);

  return {
    campusId: compact.cid,
    origin: compact.ori,
    spawn: {
      x: compact.sp.x * s,
      z: compact.sp.z * s,
      yaw: compact.sp.y,
    },
    campusBoundary: compact.cb ? decodeRing(compact.cb) : [],
    landmarks: compact.lm.map((l) => ({
      id: l.id,
      name: l.n,
      kind: l.k,
      x: l.x * s,
      z: l.z * s,
      radius: l.r * s,
      wayId: l.w || null,
    })),
    buildings: compact.b.map((b) => ({
      id: b.id,
      name: b.n || '',
      landmarkId: b.l || null,
      archetype: b.a,
      inCampus: Boolean(b.c),
      cx: b.cx * s,
      cz: b.cz * s,
      padY: b.p * s,
      height: b.h * s,
      minY: b.my ? b.my * s : 0,
      roofShape: b.rs || 'flat',
      outer: decodeRing(b.o),
      holes: (b.ho || []).map(decodeRing),
    })),
    roads: compact.r.map((r) => ({
      id: r.id,
      name: r.n || '',
      surface: r.s,
      width: r.w * s,
      inCampus: Boolean(r.c),
      pts: decodeRing(r.p),
    })),
    areas: compact.a.map((a) => ({
      id: a.id,
      name: a.n || '',
      kind: a.k,
      inCampus: Boolean(a.c),
      outer: decodeRing(a.o),
      holes: (a.ho || []).map(decodeRing),
    })),
    gates: (compact.g || []).map((g) => ({
      name: g.n || 'Campus Gate',
      x: g.x * s,
      z: g.z * s,
    })),
    trees: (compact.t || []).map((t) => ({
      x: t[0] * s,
      z: t[1] * s,
      species: t[2],
      scale: t[3] * 0.01,
      planter: Boolean(t[4]),
      seed: t[5],
    })),
  };
}

export async function loadCampusPack(campusId, onProgress) {
  const useRaw = new URLSearchParams(window.location.search).has('rawdata');
  const stylesPromise = fetch(`/data/styles_${campusId}.json`).then((r) => {
    if (!r.ok) throw new Error(`Failed to load styles_${campusId}.json`);
    return r.json();
  });

  if (useRaw) {
    onProgress(0.2, 'Loading raw campus JSON...');
    const [styles, world, heightBuf] = await Promise.all([
      stylesPromise,
      fetch('/data/world.json').then((r) => r.json()),
      fetch('/data/height.bin').then((r) => r.arrayBuffer()),
    ]);
    onProgress(1.0, 'Raw campus loaded');
    return {
      styles,
      world,
      heightGrids: decodeHeightBinary(new Uint8Array(heightBuf)),
      manifest: null,
    };
  }

  const base = `/data/pack/${campusId}`;
  const manifest = await fetch(`${base}/manifest.json`).then((r) => {
    if (!r.ok) throw new Error(`Failed to load ${base}/manifest.json`);
    return r.json();
  });

  const files = manifest.files;
  const totalBytes = Math.max(1, manifest.totalCompressedBytes);
  const progressMap = {};

  const updateProgress = (name, bytes) => {
    progressMap[name] = bytes;
    const sum = Object.values(progressMap).reduce((a, b) => a + b, 0);
    onProgress(Math.min(0.95, sum / totalBytes), 'Downloading compact campus data...');
  };

  const [styles, worldGz, heightGz] = await Promise.all([
    stylesPromise,
    fetchWithProgress(`${base}/${files.world.file}`, files.world.bytes, (b) => updateProgress('world', b)),
    fetchWithProgress(`${base}/${files.height.file}`, files.height.bytes, (b) => updateProgress('height', b)),
  ]);

  onProgress(0.97, 'Decompressing world pack...');
  const [worldRaw, heightRaw] = await Promise.all([gunzipBytes(worldGz), gunzipBytes(heightGz)]);
  const compactWorld = JSON.parse(new TextDecoder().decode(worldRaw));

  onProgress(1.0, 'Campus data ready');
  return {
    styles,
    world: decodeCompactWorld(compactWorld),
    heightGrids: decodeHeightBinary(heightRaw),
    manifest,
  };
}
