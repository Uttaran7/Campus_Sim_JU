import * as THREE from 'three';

/**
 * Paints the entire JU Main Campus ground (turf, worn soil, Main Playground
 * pitch markings, roads, paver walkways, and Aurobindo forecourt) once onto
 * an offscreen canvas texture in the campus palette.
 */
export function createPaintedGround(pack, isTouch) {
  const { core } = pack.heightGrids;
  const minX = core.minX;
  const minZ = core.minZ;
  const spanX = (core.nx - 1) * core.step;
  const spanZ = (core.nz - 1) * core.step;
  const maxX = minX + spanX;
  const maxZ = minZ + spanZ;

  // Enforce mobile VRAM budget (half-size ground canvas on touch devices)
  const size = isTouch ? 1024 : 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  const toPx = (x, z) => [((x - minX) / spanX) * size, ((z - minZ) / spanZ) * size];
  const mToPx = (m) => (m / Math.max(spanX, spanZ)) * size;

  const tracePoly = (outer, holes) => {
    ctx.beginPath();
    outer.forEach(([x, z], i) => {
      const [px, py] = toPx(x, z);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    if (holes) {
      for (const h of holes) {
        h.forEach(([x, z], i) => {
          const [px, py] = toPx(x, z);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.closePath();
      }
    }
  };

  // 1. Lush shaded woodland exterior outside campus walls
  ctx.fillStyle = '#4e7137';
  ctx.fillRect(0, 0, size, size);

  let seed = 195501;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Exterior dappled forest patches
  for (let i = 0; i < 420; i++) {
    const px = rand() * size;
    const py = rand() * size;
    const r = (0.015 + rand() * 0.04) * size;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(62, 95, 42, 0.22)' : 'rgba(98, 128, 59, 0.16)';
    ctx.beginPath();
    ctx.ellipse(px, py, r, r * (0.65 + rand() * 0.6), rand() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }

  // 2. Campus enclave grass & 3-scale painterly variation
  if (pack.world.campusBoundary?.length >= 3) {
    ctx.save();
    tracePoly(pack.world.campusBoundary);
    ctx.fillStyle = '#6f9845';
    ctx.fill();
    ctx.clip('evenodd');

    // Macro warm/cool turf patches
    for (let i = 0; i < 480; i++) {
      const x = minX + rand() * spanX;
      const z = minZ + rand() * spanZ;
      const [px, py] = toPx(x, z);
      const r = mToPx(12 + rand() * 28);
      const pick = rand();
      if (pick < 0.45) ctx.fillStyle = 'rgba(130, 166, 74, 0.22)';
      else if (pick < 0.85) ctx.fillStyle = 'rgba(79, 118, 48, 0.22)';
      else ctx.fillStyle = 'rgba(155, 134, 88, 0.16)';
      ctx.beginPath();
      ctx.ellipse(px, py, r, r * (0.6 + rand() * 0.6), rand() * Math.PI, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine painterly dabs
    for (let i = 0; i < 1800; i++) {
      const px = rand() * size;
      const py = rand() * size;
      const r = mToPx(1.8 + rand() * 4.5);
      ctx.fillStyle = rand() > 0.5 ? 'rgba(146, 178, 86, 0.14)' : 'rgba(66, 102, 42, 0.14)';
      ctx.beginPath();
      ctx.arc(px, py, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 3. OSM land-cover areas (grass, wood, parking, pitches)
  for (const a of pack.world.areas) {
    if (a.kind === 'water') continue;
    tracePoly(a.outer, a.holes);
    if (a.kind === 'wood') ctx.fillStyle = 'rgba(67, 107, 45, 0.85)';
    else if (a.kind === 'parking') ctx.fillStyle = '#8b877d';
    else if (a.kind === 'pitch') ctx.fillStyle = '#739c46';
    else ctx.fillStyle = 'rgba(116, 158, 72, 0.55)';
    ctx.fill('evenodd');
  }

  // 4. Main Playground worn earth patches + crisp white football pitch markings
  const mp = pack.world.areas.find((a) => a.landmarkId === 'main_playground' || (a.name || '').includes('Playground'));
  if (mp) {
    ctx.save();
    tracePoly(mp.outer);
    ctx.clip();

    // Worn reddish-brown Kolkata maidan dirt patches in center & goalmouths
    for (const [dx, dz, rx, rz, alpha] of [
      [0, 0, 22, 34, 0.34],
      [0, -50, 18, 12, 0.52],
      [0, 50, 18, 12, 0.52],
      [-28, 12, 16, 22, 0.20],
      [25, -18, 16, 20, 0.20],
    ]) {
      const [px, py] = toPx(dx, dz);
      const grad = ctx.createRadialGradient(px, py, 2, px, py, mToPx(Math.max(rx, rz)));
      grad.addColorStop(0, `rgba(176, 139, 94, ${alpha})`);
      grad.addColorStop(1, 'rgba(176, 139, 94, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(px, py, mToPx(rx), mToPx(rz), 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Football pitch markings (-46..+46m wide, -56..+56m long)
    const [x0, y0] = toPx(-44, -56);
    const [x1, y1] = toPx(44, 56);
    const pw = x1 - x0;
    const ph = y1 - y0;
    const [cx, cy] = toPx(0, 0);

    ctx.strokeStyle = 'rgba(248, 246, 236, 0.78)';
    ctx.lineWidth = Math.max(1.5, mToPx(0.32));
    ctx.strokeRect(x0, y0, pw, ph);

    // Halfway line & center circle
    ctx.beginPath();
    ctx.moveTo(x0, cy);
    ctx.lineTo(x1, cy);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, mToPx(9.15), 0, Math.PI * 2);
    ctx.stroke();

    // Penalty & goal boxes (north and south)
    const penW = mToPx(40.3);
    const penD = mToPx(16.5);
    const goalW = mToPx(18.3);
    const goalD = mToPx(5.5);
    ctx.strokeRect(cx - penW / 2, y0, penW, penD);
    ctx.strokeRect(cx - goalW / 2, y0, goalW, goalD);
    ctx.strokeRect(cx - penW / 2, y1 - penD, penW, penD);
    ctx.strokeRect(cx - goalW / 2, y1 - goalD, goalW, goalD);

    ctx.restore();
  }

  // 5. Aurobindo Bhavan front forecourt & concrete driveway plaza
  {
    ctx.save();
    const [fx, fy] = toPx(4.0, 92.0);
    ctx.translate(fx, fy);
    ctx.rotate(-0.342); // -19.59 deg matching Aurobindo Bhavan
    ctx.fillStyle = '#c5bca9';
    ctx.fillRect(mToPx(-44), mToPx(-26), mToPx(92), mToPx(17));
    // Clipped front lawn bed inset
    ctx.fillStyle = '#5e8c3d';
    ctx.fillRect(mToPx(-30), mToPx(-21), mToPx(24), mToPx(9));
    ctx.fillRect(mToPx(19), mToPx(-21), mToPx(24), mToPx(9));
    ctx.restore();
  }

  // 6. Water shore rims (gives Jheel & campus ponds a natural masonry/earth bank edge)
  for (const a of pack.world.areas) {
    if (a.kind !== 'water') continue;
    tracePoly(a.outer);
    ctx.lineWidth = mToPx(3.6);
    ctx.strokeStyle = '#927966';
    ctx.stroke();
    ctx.fillStyle = '#335d5b';
    ctx.fill();
  }

  // 7. Roads, sidewalks & paths (curb stroke first, then road surface)
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  for (const pass of ['curb', 'fill']) {
    for (const r of pack.world.roads) {
      if (!r.pts || r.pts.length < 2) continue;
      ctx.beginPath();
      r.pts.forEach(([x, z], i) => {
        const [px, py] = toPx(x, z);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });

      if (pass === 'curb') {
        ctx.lineWidth = Math.max(1.5, mToPx(r.width + 1.3));
        ctx.strokeStyle = r.surface === 'walk' ? 'rgba(130, 118, 100, 0.55)' : '#8d8474';
        ctx.stroke();
      } else {
        ctx.lineWidth = Math.max(1.0, mToPx(r.width));
        if (r.surface === 'asphalt') ctx.strokeStyle = '#575b61';
        else if (r.surface === 'campus_road') ctx.strokeStyle = '#c2baa8';
        else if (r.surface === 'walk') ctx.strokeStyle = '#cbbca4';
        else ctx.strokeStyle = '#b4a287';
        ctx.stroke();
      }
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = isTouch ? 4 : 8;
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;

  return { texture, minX, maxX, minZ, maxZ };
}
