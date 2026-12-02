import * as THREE from 'three';
import { ADDA_TOPICS } from './dialogues.js';

// Verified clear grassy spots inside Green Zone (-160.6, -115.7), safely south/west/east of Green Zone pond (-150.9, -132.9)
export const GREEN_ZONE_CIRCLES = [
  {
    id: 'gz_canteen',
    topicId: 'canteen_cha',
    name: 'Pondside Neem Circle',
    x: -154.0,
    z: -115.0,
    seatX: -154.0,
    seatZ: -112.7,
    faceYaw: 0, // sits at z=-112.7 facing -Z (north toward circle center -115.0)
    npcOffsets: [
      { dx: -2.0, dz: -0.9, shirt: '#a83c2c', hair: '#191413', hasCig: true },
      { dx: 1.9, dz: -0.8, shirt: '#31577a', hair: '#251a14', hasCig: false },
      { dx: 0.2, dz: -2.2, shirt: '#c98e2b', hair: '#171413', hasCig: true },
    ],
  },
  {
    id: 'gz_graffiti',
    topicId: 'wall_graffiti',
    name: 'East Shade Circle',
    x: -138.0,
    z: -109.0,
    seatX: -138.0,
    seatZ: -106.7,
    faceYaw: 0,
    npcOffsets: [
      { dx: -1.8, dz: -0.7, shirt: '#496e46', hair: '#181412', hasCig: true },
      { dx: 1.8, dz: -0.9, shirt: '#823f5f', hair: '#1f1816', hasCig: false },
      { dx: 0.0, dz: -2.0, shirt: '#d2bf94', hair: '#2b2019', hasCig: false },
    ],
  },
  {
    id: 'gz_placements',
    topicId: 'comrade_placements',
    name: 'West Roots Circle',
    x: -176.0,
    z: -113.0,
    seatX: -176.0,
    seatZ: -110.7,
    faceYaw: 0,
    npcOffsets: [
      { dx: -1.9, dz: -0.6, shirt: '#2b476b', hair: '#181514', hasCig: false },
      { dx: 1.8, dz: -0.9, shirt: '#b64928', hair: '#1b1615', hasCig: true },
      { dx: -0.1, dz: -2.1, shirt: '#526149', hair: '#241b16', hasCig: false },
    ],
  },
  {
    id: 'gz_fest',
    topicId: 'fest_budget',
    name: 'Central Lawn Circle',
    x: -166.0,
    z: -101.0,
    seatX: -166.0,
    seatZ: -98.7,
    faceYaw: 0,
    npcOffsets: [
      { dx: -1.8, dz: -1.0, shirt: '#7b322c', hair: '#1a1615', hasCig: true },
      { dx: 1.7, dz: -0.7, shirt: '#39686b', hair: '#211815', hasCig: false },
      { dx: 0.3, dz: -2.1, shirt: '#d49a3a', hair: '#181412', hasCig: false },
    ],
  },
  {
    id: 'gz_michil',
    topicId: 'monsoon_michil',
    name: 'Blue Earth Trail Circle',
    x: -162.0,
    z: -89.0,
    seatX: -162.0,
    seatZ: -86.7,
    faceYaw: 0,
    npcOffsets: [
      { dx: -1.7, dz: -0.8, shirt: '#3d5846', hair: '#1b1615', hasCig: false },
      { dx: 1.8, dz: -0.9, shirt: '#993d32', hair: '#181412', hasCig: true },
      { dx: -0.2, dz: -2.0, shirt: '#6a4b73', hair: '#231a16', hasCig: false },
    ],
  },
];

function appendCylToBuf(buf, cx, cy, cz, rt, rb, h, segs, colorHex) {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs);
  g.translate(cx, cy, cz);
  const p = g.attributes.position.array;
  const n = g.attributes.normal.array;
  const idx = g.index.array;
  const c = new THREE.Color(colorHex);
  const base = buf.pos.length / 3;
  for (let i = 0; i < p.length / 3; i++) {
    buf.pos.push(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
    buf.norm.push(n[i * 3], n[i * 3 + 1], n[i * 3 + 2]);
    buf.col.push(c.r, c.g, c.b);
    buf.em.push(0);
  }
  for (let i = 0; i < idx.length; i++) buf.idx.push(base + idx[i]);
  g.dispose();
}

/**
 * Builds visual ground mats & clay cha bhar cups in Green Zone circles (1 merged mesh),
 * plus manages proximity & interactive Banglish political conversation UI.
 */
export function createAddaManager({ terrain, sharedUniforms, toonMat, onOpen, onClose, onLighter }) {
  const buf = { pos: [], norm: [], col: [], em: [], idx: [] };

  for (const spot of GREEN_ZONE_CIRCLES) {
    const gy = terrain.sampleHeight(spot.x, spot.z);
    // Low woven bamboo mat / brick circle plinth at circle center
    appendCylToBuf(buf, spot.x, gy + 0.025, spot.z, 2.55, 2.65, 0.05, 14, '#7d6b52');
    appendCylToBuf(buf, spot.x, gy + 0.045, spot.z, 0.42, 0.44, 0.04, 10, '#c29e68');
    // Clay bhar cups & newspaper tray
    appendCylToBuf(buf, spot.x - 0.14, gy + 0.11, spot.z + 0.08, 0.045, 0.032, 0.09, 7, '#b86239');
    appendCylToBuf(buf, spot.x + 0.12, gy + 0.11, spot.z - 0.06, 0.045, 0.032, 0.09, 7, '#b86239');
    appendCylToBuf(buf, spot.x + 0.02, gy + 0.10, spot.z + 0.18, 0.045, 0.032, 0.09, 7, '#b86239');
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(buf.pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(buf.norm, 3));
  geo.setAttribute('aColor', new THREE.Float32BufferAttribute(buf.col, 3));
  geo.setAttribute('aEmissive', new THREE.Float32BufferAttribute(buf.em, 1));
  geo.setIndex(buf.idx);
  geo.computeBoundingSphere();

  const propsMesh = new THREE.Mesh(geo, toonMat);
  propsMesh.receiveShadow = true;
  propsMesh.castShadow = true;
  propsMesh.name = 'GreenZoneAddaSpots';

  // DOM panel hooks
  const panelEl = document.getElementById('adda-panel');
  const titleEl = document.getElementById('adda-title');
  const speakerEl = document.getElementById('adda-speaker');
  const lineEl = document.getElementById('adda-line');
  const choicesEl = document.getElementById('adda-choices');
  const leaveBtn = document.getElementById('adda-leave-btn');

  let activeSpot = null;
  let activeTopic = null;
  let activeNodeId = null;

  function isOpen() {
    return activeSpot !== null;
  }

  function findNearestSpot(px, pz, maxDist = 4.9) {
    let best = null;
    let bestD = maxDist;
    for (const s of GREEN_ZONE_CIRCLES) {
      const d = Math.hypot(px - s.x, pz - s.z);
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    return best;
  }

  function renderNode() {
    if (!activeTopic || !activeNodeId) return;
    const node = activeTopic.nodes[activeNodeId];
    if (!node) return;
    if (titleEl) titleEl.textContent = `${activeTopic.title} · ${activeTopic.circleName}`;
    if (speakerEl) speakerEl.textContent = node.speaker;
    if (lineEl) lineEl.textContent = node.line;
    if (choicesEl) {
      choicesEl.innerHTML = '';
      if (node.choices && node.choices.length > 0) {
        node.choices.forEach((ch, idx) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'adda-choice-btn';
          btn.textContent = `[${idx + 1}] ${ch.label}`;
          btn.addEventListener('click', () => selectChoice(idx));
          choicesEl.appendChild(btn);
        });
      } else {
        const doneBtn = document.createElement('button');
        doneBtn.type = 'button';
        doneBtn.className = 'adda-choice-btn adda-finish-btn';
        doneBtn.textContent = '[Esc / E] Stand up & keep exploring campus';
        doneBtn.addEventListener('click', () => close());
        choicesEl.appendChild(doneBtn);
      }
    }
  }

  function open(spot) {
    const chosen = spot || GREEN_ZONE_CIRCLES[0];
    activeSpot = chosen;
    activeTopic = ADDA_TOPICS[chosen.topicId];
    activeNodeId = activeTopic.startNode;
    renderNode();
    document.body.classList.add('adda-open');
    if (panelEl) panelEl.classList.add('open');
    if (onLighter) onLighter();
    if (onOpen) onOpen(chosen);
    return chosen;
  }

  function close() {
    if (!activeSpot) return;
    activeSpot = null;
    activeTopic = null;
    activeNodeId = null;
    document.body.classList.remove('adda-open');
    if (panelEl) panelEl.classList.remove('open');
    if (onClose) onClose();
  }

  function selectChoice(index) {
    if (!activeTopic || !activeNodeId) return false;
    const node = activeTopic.nodes[activeNodeId];
    if (!node?.choices || !node.choices[index]) return false;
    activeNodeId = node.choices[index].next;
    renderNode();
    return true;
  }

  leaveBtn?.addEventListener('click', () => close());

  window.addEventListener('keydown', (e) => {
    if (!isOpen()) return;
    if (e.code === 'Digit1') {
      selectChoice(0);
    } else if (e.code === 'Digit2') {
      selectChoice(1);
    } else if (e.code === 'Digit3') {
      selectChoice(2);
    } else if (e.code === 'Escape' || (e.code === 'KeyE' && !e.repeat)) {
      e.stopImmediatePropagation();
      close();
    }
  });

  return {
    mesh: propsMesh,
    spots: GREEN_ZONE_CIRCLES,
    findNearestSpot,
    open,
    close,
    selectChoice,
    isOpen,
    getState: () =>
      activeSpot
        ? { spotId: activeSpot.id, topicId: activeTopic?.id, nodeId: activeNodeId }
        : null,
  };
}
