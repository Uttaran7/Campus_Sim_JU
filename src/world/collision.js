function pointInRing(x, z, ring) {
  let inside = false;
  const n = ring.length;
  for (let i = 0, j = n - 1; i < n; j = i++) {
    const [xi, zi] = ring[i];
    const [xj, zj] = ring[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / ((zj - zi) || 1e-12) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function closestPointOnSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz;
  if (len2 < 1e-10) return [ax, az];
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / len2));
  return [ax + t * dx, az + t * dz];
}

function segmentIntersectT(ax, az, bx, bz, cx, cz, dx, dz) {
  const rx = bx - ax;
  const rz = bz - az;
  const sx = dx - cx;
  const sz = dz - cz;
  const denom = rx * sz - rz * sx;
  if (Math.abs(denom) < 1e-9) return Infinity;
  const qpx = cx - ax;
  const qpz = cz - az;
  const t = (qpx * sz - qpz * sx) / denom;
  const u = (qpx * rz - qpz * rx) / denom;
  if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return t;
  return Infinity;
}

export function createCollisionIndex(buildings, campusBoundary = [], extraWallPolys = []) {
  const CELL = 25;
  const grid = new Map();
  const entries = [];

  const allEntries = [...(buildings || []), ...(extraWallPolys || [])];
  for (const b of allEntries) {
    if (!b.outer || b.outer.length < 3) continue;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const [x, z] of b.outer) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    const entry = { outer: b.outer, minX, maxX, minZ, maxZ };
    const idx = entries.length;
    entries.push(entry);

    const cx0 = Math.floor((minX - 2) / CELL);
    const cx1 = Math.floor((maxX + 2) / CELL);
    const cz0 = Math.floor((minZ - 2) / CELL);
    const cz1 = Math.floor((maxZ + 2) / CELL);
    for (let cz = cz0; cz <= cz1; cz++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const key = `${cx}_${cz}`;
        let list = grid.get(key);
        if (!list) {
          list = [];
          grid.set(key, list);
        }
        list.push(idx);
      }
    }
  }

  function keepInsideCampus(x, z, inset = 1.6) {
    if (!campusBoundary || campusBoundary.length < 3) return [x, z];
    let bestD2 = Infinity;
    let bestX = x;
    let bestZ = z;
    const n = campusBoundary.length;
    for (let i = 0; i < n; i++) {
      const [ax, az] = campusBoundary[i];
      const [bx, bz] = campusBoundary[(i + 1) % n];
      const [qx, qz] = closestPointOnSegment(x, z, ax, az, bx, bz);
      const d2 = (x - qx) * (x - qx) + (z - qz) * (z - qz);
      if (d2 < bestD2) {
        bestD2 = d2;
        bestX = qx;
        bestZ = qz;
      }
    }
    const inside = pointInRing(x, z, campusBoundary);
    const dist = Math.sqrt(bestD2);
    if (!inside) {
      const nx = dist > 1e-5 ? (bestX - x) / dist : 0;
      const nz = dist > 1e-5 ? (bestZ - z) / dist : 0;
      return [bestX + nx * inset, bestZ + nz * inset];
    }
    if (dist < inset && dist > 1e-5) {
      const nx = (x - bestX) / dist;
      const nz = (z - bestZ) / dist;
      return [bestX + nx * inset, bestZ + nz * inset];
    }
    return [x, z];
  }

  function pushOut(x, z, radius) {
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    const checked = new Set();

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const list = grid.get(`${cx + dx}_${cz + dz}`);
        if (!list) continue;
        for (const idx of list) {
          if (checked.has(idx)) continue;
          checked.add(idx);
          const e = entries[idx];
          if (x < e.minX - radius || x > e.maxX + radius || z < e.minZ - radius || z > e.maxZ + radius) {
            continue;
          }

          const ring = e.outer;
          let bestDist2 = Infinity;
          let bestX = x;
          let bestZ = z;
          for (let i = 0; i < ring.length; i++) {
            const [ax, az] = ring[i];
            const [bx, bz] = ring[(i + 1) % ring.length];
            const [qx, qz] = closestPointOnSegment(x, z, ax, az, bx, bz);
            const d2 = (x - qx) * (x - qx) + (z - qz) * (z - qz);
            if (d2 < bestDist2) {
              bestDist2 = d2;
              bestX = qx;
              bestZ = qz;
            }
          }

          const inside = pointInRing(x, z, ring);
          const dist = Math.sqrt(bestDist2);
          if (inside) {
            const nx = dist > 1e-5 ? (bestX - x) / dist : 0;
            const nz = dist > 1e-5 ? (bestZ - z) / dist : 1;
            x = bestX + nx * radius;
            z = bestZ + nz * radius;
          } else if (dist < radius && dist > 1e-5) {
            const nx = (x - bestX) / dist;
            const nz = (z - bestZ) / dist;
            x = bestX + nx * radius;
            z = bestZ + nz * radius;
          }
        }
      }
    }
    return [x, z];
  }

  const rayChecked = new Set();

  function isPointBlocked(x, z, radius = 0.55) {
    if (campusBoundary && campusBoundary.length >= 3 && !pointInRing(x, z, campusBoundary)) {
      return true;
    }
    const cx = Math.floor(x / CELL);
    const cz = Math.floor(z / CELL);
    rayChecked.clear();
    const r2 = radius * radius;
    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const list = grid.get(`${cx + dx}_${cz + dz}`);
        if (!list) continue;
        for (const idx of list) {
          if (rayChecked.has(idx)) continue;
          rayChecked.add(idx);
          const e = entries[idx];
          if (x < e.minX - radius || x > e.maxX + radius || z < e.minZ - radius || z > e.maxZ + radius) {
            continue;
          }
          if (pointInRing(x, z, e.outer)) return true;
          const ring = e.outer;
          for (let i = 0; i < ring.length; i++) {
            const [ax, az] = ring[i];
            const [bx, bz] = ring[(i + 1) % ring.length];
            const [qx, qz] = closestPointOnSegment(x, z, ax, az, bx, bz);
            const d2 = (x - qx) * (x - qx) + (z - qz) * (z - qz);
            if (d2 < r2) return true;
          }
        }
      }
    }
    return false;
  }

  function raycastCamera(ox, oz, camX, camZ, margin = 0.65) {
    const segMinX = Math.min(ox, camX) - 1;
    const segMaxX = Math.max(ox, camX) + 1;
    const segMinZ = Math.min(oz, camZ) - 1;
    const segMaxZ = Math.max(oz, camZ) + 1;

    const cx0 = Math.floor(segMinX / CELL);
    const cx1 = Math.floor(segMaxX / CELL);
    const cz0 = Math.floor(segMinZ / CELL);
    const cz1 = Math.floor(segMaxZ / CELL);

    let bestT = 1.0;
    rayChecked.clear();

    for (let cz = cz0; cz <= cz1; cz++) {
      for (let cx = cx0; cx <= cx1; cx++) {
        const list = grid.get(`${cx}_${cz}`);
        if (!list) continue;
        for (const idx of list) {
          if (rayChecked.has(idx)) continue;
          rayChecked.add(idx);
          const e = entries[idx];
          if (segMaxX < e.minX || segMinX > e.maxX || segMaxZ < e.minZ || segMinZ > e.maxZ) {
            continue;
          }
          const ring = e.outer;
          for (let i = 0; i < ring.length; i++) {
            const [ax, az] = ring[i];
            const [bx, bz] = ring[(i + 1) % ring.length];
            const t = segmentIntersectT(ox, oz, camX, camZ, ax, az, bx, bz);
            if (t < bestT) bestT = t;
          }
        }
      }
    }

    if (campusBoundary && campusBoundary.length >= 3) {
      const n = campusBoundary.length;
      for (let i = 0; i < n; i++) {
        const [ax, az] = campusBoundary[i];
        const [bx, bz] = campusBoundary[(i + 1) % n];
        const t = segmentIntersectT(ox, oz, camX, camZ, ax, az, bx, bz);
        if (t < bestT) bestT = t;
      }
    }

    if (bestT < 1.0) {
      const len = Math.hypot(camX - ox, camZ - oz);
      const tSafe = Math.max(0.22, bestT - margin / Math.max(len, 1e-4));
      return {
        x: ox + (camX - ox) * tSafe,
        z: oz + (camZ - oz) * tSafe,
        hit: true,
        t: tSafe,
      };
    }
    return { x: camX, z: camZ, hit: false, t: 1.0 };
  }

  return {
    resolveMove(x, z, dx, dz, radius = 0.55) {
      let nx = x + dx;
      let nz = z + dz;
      [nx, nz] = keepInsideCampus(nx, nz, 1.8);
      [nx, nz] = pushOut(nx, nz, radius);
      [nx, nz] = pushOut(nx, nz, radius);
      [nx, nz] = keepInsideCampus(nx, nz, 1.8);
      return { x: nx, z: nz };
    },
    isPointBlocked,
    raycastCamera,
  };
}
