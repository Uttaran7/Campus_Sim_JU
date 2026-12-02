import { LANDMARKS } from '../config.js';
import { GREEN_ZONE_CIRCLES } from '../gameplay/adda.js';

export function createCampusMinimap(worldData, { onOpenChange } = {}) {
  const miniCanvas = document.getElementById('minimap-canvas');
  const fullModal = document.getElementById('fullmap-modal');
  const fullCanvas = document.getElementById('fullmap-canvas');
  const fullCloseBtn = document.getElementById('fullmap-close-btn');
  const miniWrap = document.getElementById('minimap-wrap');

  const miniCtx = miniCanvas ? miniCanvas.getContext('2d') : null;
  const fullCtx = fullCanvas ? fullCanvas.getContext('2d') : null;

  // Compute tight world bounds around JU campus boundary
  let minX = -350, maxX = 165, minZ = -705, maxZ = 235;
  if (worldData.campusBoundary?.length >= 3) {
    minX = Infinity; maxX = -Infinity; minZ = Infinity; maxZ = -Infinity;
    for (const [x, z] of worldData.campusBoundary) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    minX -= 22; maxX += 22; minZ -= 22; maxZ += 22;
  }

  const worldW = maxX - minX;
  const worldH = maxZ - minZ;
  const PIXEL_PER_M = 1.45;
  const MAP_W = Math.round(worldW * PIXEL_PER_M);
  const MAP_H = Math.round(worldH * PIXEL_PER_M);

  const baseCanvas = document.createElement('canvas');
  baseCanvas.width = MAP_W;
  baseCanvas.height = MAP_H;
  const bCtx = baseCanvas.getContext('2d');

  const toMapX = (wx) => (wx - minX) * PIXEL_PER_M;
  const toMapY = (wz) => (wz - minZ) * PIXEL_PER_M;

  function drawRing(ctx, pts) {
    if (!pts?.length) return;
    ctx.beginPath();
    ctx.moveTo(toMapX(pts[0][0]), toMapY(pts[0][1]));
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(toMapX(pts[i][0]), toMapY(pts[i][1]));
    }
    ctx.closePath();
  }

  function paintStaticMap() {
    bCtx.fillStyle = '#dde3cf';
    bCtx.fillRect(0, 0, MAP_W, MAP_H);

    // Subtle 50m survey grid
    bCtx.strokeStyle = 'rgba(40, 60, 45, 0.08)';
    bCtx.lineWidth = 1;
    for (let x = Math.ceil(minX / 50) * 50; x <= maxX; x += 50) {
      const mx = toMapX(x);
      bCtx.beginPath(); bCtx.moveTo(mx, 0); bCtx.lineTo(mx, MAP_H); bCtx.stroke();
    }
    for (let z = Math.ceil(minZ / 50) * 50; z <= maxZ; z += 50) {
      const my = toMapY(z);
      bCtx.beginPath(); bCtx.moveTo(0, my); bCtx.lineTo(MAP_W, my); bCtx.stroke();
    }

    // Campus polygon fill
    if (worldData.campusBoundary?.length >= 3) {
      drawRing(bCtx, worldData.campusBoundary);
      bCtx.fillStyle = '#cde0b2';
      bCtx.fill();
      bCtx.strokeStyle = '#734d39';
      bCtx.lineWidth = 3;
      bCtx.stroke();
    }

    // Areas (pitches & water ponds)
    for (const a of worldData.areas || []) {
      drawRing(bCtx, a.outer);
      if (a.kind === 'water') {
        bCtx.fillStyle = '#4c94ac';
        bCtx.fill();
      } else if (a.kind === 'pitch') {
        bCtx.fillStyle = '#89ba65';
        bCtx.fill();
        bCtx.strokeStyle = '#d5e6c5';
        bCtx.lineWidth = 1.5;
        bCtx.stroke();
      }
    }

    // Roads & paths
    bCtx.lineCap = 'round';
    bCtx.lineJoin = 'round';
    for (const r of worldData.roads || []) {
      if (!r.pts || r.pts.length < 2) continue;
      bCtx.beginPath();
      bCtx.moveTo(toMapX(r.pts[0][0]), toMapY(r.pts[0][1]));
      for (let i = 1; i < r.pts.length; i++) {
        bCtx.lineTo(toMapX(r.pts[i][0]), toMapY(r.pts[i][1]));
      }
      bCtx.strokeStyle = r.surface === 'campus_road' ? '#c8bca6' : '#d8d0be';
      bCtx.lineWidth = Math.max(2.2, (r.width || 4) * PIXEL_PER_M * 0.9);
      bCtx.stroke();

      bCtx.strokeStyle = r.surface === 'campus_road' ? '#f7f3ea' : '#ebe4d5';
      bCtx.lineWidth = Math.max(1.2, (r.width || 4) * PIXEL_PER_M * 0.6);
      bCtx.stroke();
    }

    // Trees (subtle canopy dots)
    bCtx.fillStyle = 'rgba(65, 114, 52, 0.35)';
    for (const t of worldData.trees || []) {
      const tx = toMapX(t.x);
      const ty = toMapY(t.z);
      bCtx.beginPath();
      bCtx.arc(tx, ty, 3.2 * (t.scale || 1), 0, Math.PI * 2);
      bCtx.fill();
    }

    // Buildings
    for (const b of worldData.buildings || []) {
      drawRing(bCtx, b.outer);
      bCtx.fillStyle = b.landmarkId ? '#b8432d' : '#c98569';
      bCtx.fill();
      bCtx.strokeStyle = b.landmarkId ? '#6e1f14' : '#7b4938';
      bCtx.lineWidth = 1;
      bCtx.stroke();
    }

    // Green Zone adda markers
    for (const g of GREEN_ZONE_CIRCLES) {
      const gx = toMapX(g.x);
      const gy = toMapY(g.z);
      bCtx.fillStyle = '#2d5c2b';
      bCtx.beginPath();
      bCtx.arc(gx, gy, 3.2, 0, Math.PI * 2);
      bCtx.fill();
    }

    // Landmark pins on static base map
    bCtx.font = '600 13px system-ui, -apple-system, sans-serif';
    bCtx.textAlign = 'center';
    bCtx.textBaseline = 'middle';
    for (const l of worldData.landmarks || LANDMARKS) {
      if (typeof l.x !== 'number') continue;
      const lx = toMapX(l.x);
      const ly = toMapY(l.z);
      bCtx.fillStyle = '#8b1e16';
      bCtx.beginPath();
      bCtx.arc(lx, ly, 4.5, 0, Math.PI * 2);
      bCtx.fill();
      bCtx.strokeStyle = '#fff';
      bCtx.lineWidth = 1.4;
      bCtx.stroke();
    }
  }

  paintStaticMap();

  let fullMapOpen = false;
  let lastPx = 0;
  let lastPz = 0;

  function renderFullMap(px, pz) {
    if (!fullCtx || !fullCanvas) return;
    const cw = fullCanvas.width;
    const ch = fullCanvas.height;
    fullCtx.clearRect(0, 0, cw, ch);
    fullCtx.fillStyle = '#d4dcc6';
    fullCtx.fillRect(0, 0, cw, ch);

    const scale = Math.min((cw - 48) / MAP_W, (ch - 48) / MAP_H);
    const ox = (cw - MAP_W * scale) * 0.5;
    const oy = (ch - MAP_H * scale) * 0.5;

    fullCtx.save();
    fullCtx.translate(ox, oy);
    fullCtx.scale(scale, scale);
    fullCtx.drawImage(baseCanvas, 0, 0);

    // Draw readable landmark labels on Full Map
    fullCtx.font = `700 ${Math.round(14 / scale)}px system-ui, -apple-system, sans-serif`;
    fullCtx.textAlign = 'center';
    fullCtx.textBaseline = 'bottom';
    for (const l of worldData.landmarks || []) {
      const lx = toMapX(l.x);
      const ly = toMapY(l.z) - 8 / scale;
      fullCtx.lineWidth = 3 / scale;
      fullCtx.strokeStyle = 'rgba(252, 249, 240, 0.92)';
      fullCtx.strokeText(l.name, lx, ly);
      fullCtx.fillStyle = '#331c17';
      fullCtx.fillText(l.name, lx, ly);
    }

    // Player live marker
    const pmx = toMapX(px);
    const pmy = toMapY(pz);
    fullCtx.fillStyle = '#ffcb3d';
    fullCtx.strokeStyle = '#181412';
    fullCtx.lineWidth = 2.5 / scale;
    fullCtx.beginPath();
    fullCtx.arc(pmx, pmy, 7 / scale, 0, Math.PI * 2);
    fullCtx.fill();
    fullCtx.stroke();
    fullCtx.restore();
  }

  function update(px, pz, yaw) {
    lastPx = px;
    lastPz = pz;

    if (miniCtx && miniCanvas) {
      const w = miniCanvas.width;
      const h = miniCanvas.height;
      const r = w * 0.5;

      miniCtx.clearRect(0, 0, w, h);
      miniCtx.save();
      miniCtx.beginPath();
      miniCtx.arc(r, r, r - 2, 0, Math.PI * 2);
      miniCtx.clip();

      miniCtx.fillStyle = '#dde3cf';
      miniCtx.fillRect(0, 0, w, h);

      // Center on player & rotate so player's forward (-Z when yaw=0) points UP (-Y on canvas)
      miniCtx.translate(r, r);
      miniCtx.rotate(yaw);
      const zoom = 1.15;
      miniCtx.scale(zoom, zoom);
      miniCtx.drawImage(baseCanvas, -toMapX(px), -toMapY(pz));
      miniCtx.restore();

      // North indicator dot orbiting bezel
      const nAng = yaw - Math.PI * 0.5;
      const nx = r + Math.cos(nAng) * (r - 10);
      const ny = r + Math.sin(nAng) * (r - 10);
      miniCtx.fillStyle = '#991f17';
      miniCtx.beginPath();
      miniCtx.arc(nx, ny, 7.5, 0, Math.PI * 2);
      miniCtx.fill();
      miniCtx.fillStyle = '#fff';
      miniCtx.font = 'bold 9px system-ui, sans-serif';
      miniCtx.textAlign = 'center';
      miniCtx.textBaseline = 'middle';
      miniCtx.fillText('N', nx, ny + 0.5);

      // Player triangle in center
      miniCtx.save();
      miniCtx.translate(r, r);
      miniCtx.beginPath();
      miniCtx.moveTo(0, -8);
      miniCtx.lineTo(5.5, 6);
      miniCtx.lineTo(0, 3);
      miniCtx.lineTo(-5.5, 6);
      miniCtx.closePath();
      miniCtx.fillStyle = '#9b1f18';
      miniCtx.fill();
      miniCtx.strokeStyle = '#ffffff';
      miniCtx.lineWidth = 1.6;
      miniCtx.stroke();
      miniCtx.restore();
    }

    if (fullMapOpen) {
      renderFullMap(px, pz);
    }
  }

  function setFullMapOpen(open) {
    fullMapOpen = !!open;
    if (fullModal) {
      fullModal.classList.toggle('open', fullMapOpen);
    }
    if (fullMapOpen) {
      renderFullMap(lastPx, lastPz);
    }
    if (onOpenChange) onOpenChange(fullMapOpen);
    return fullMapOpen;
  }

  function toggleFullMap() {
    return setFullMapOpen(!fullMapOpen);
  }

  miniWrap?.addEventListener('click', () => toggleFullMap());
  fullCloseBtn?.addEventListener('click', () => setFullMapOpen(false));
  fullModal?.addEventListener('click', (e) => {
    if (e.target === fullModal) setFullMapOpen(false);
  });

  window.addEventListener('keydown', (e) => {
    if (fullMapOpen && (e.code === 'Escape' || (e.code === 'KeyM' && !e.repeat))) {
      e.stopImmediatePropagation();
      setFullMapOpen(false);
    }
  });

  return {
    update,
    toggleFullMap,
    setFullMapOpen,
    isFullMapOpen: () => fullMapOpen,
  };
}
