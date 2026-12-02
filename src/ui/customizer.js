import { DEFAULT_AVATAR, saveAvatar } from '../player/character.js';

const PALETTES = {
  top: [
    { name: 'Terracotta', hex: '#b3432b' },
    { name: 'Off-White Khadi', hex: '#efe7d6' },
    { name: 'Deep Indigo', hex: '#28587b' },
    { name: 'Neem Olive', hex: '#41694a' },
    { name: 'Marigold', hex: '#c98e2b' },
    { name: 'Plum', hex: '#5d3962' },
    { name: 'Charcoal', hex: '#23262b' },
  ],
  bottom: [
    { name: 'Slate Denim', hex: '#2a3342' },
    { name: 'Black', hex: '#1e2024' },
    { name: 'Khaki', hex: '#6c5a44' },
    { name: 'Cream Pajama', hex: '#ebe2d0' },
  ],
  skin: [
    { name: 'Light Warm', hex: '#d8a175' },
    { name: 'Medium Warm', hex: '#be8356' },
    { name: 'Wheatish', hex: '#a4693f' },
    { name: 'Rich Brown', hex: '#89522e' },
    { name: 'Deep Brown', hex: '#6d3f22' },
  ],
  hair: [
    { name: 'Jet Black', hex: '#1a1615' },
    { name: 'Dark Espresso', hex: '#2c1f18' },
    { name: 'Chestnut', hex: '#473021' },
    { name: 'Salt & Pepper', hex: '#5f5b58' },
  ],
  bag: [
    { name: 'Handloom Brown', hex: '#7a4f2d' },
    { name: 'Crimson Cotton', hex: '#8e2d25' },
    { name: 'Forest Jhola', hex: '#325343' },
    { name: 'Indigo Cloth', hex: '#2c3a4c' },
  ],
};

export function createCharacterCustomizer({ character, onOpen, onClose }) {
  const panelEl = document.getElementById('customizer-panel');
  const bodyEl = document.getElementById('customizer-controls');
  const doneBtn = document.getElementById('customizer-done-btn');
  const randBtn = document.getElementById('customizer-rand-btn');
  const hudAvatarBtn = document.getElementById('avatar-btn');

  let openFlag = false;
  let afterCloseCb = null;
  let cfg = { ...DEFAULT_AVATAR, ...character.getConfig() };

  function applyConfig(partial) {
    cfg = { ...cfg, ...partial };
    character.rebuildAvatar(cfg);
    saveAvatar(cfg);
    renderControls();
    return { ...cfg };
  }

  function renderControls() {
    if (!bodyEl) return;
    bodyEl.innerHTML = '';

    // Outfit style toggle
    const styleRow = document.createElement('div');
    styleRow.className = 'cust-row';
    styleRow.innerHTML = '<span class="cust-label">Outfit Style</span>';
    const pillWrap = document.createElement('div');
    pillWrap.className = 'cust-pills';
    for (const [val, label] of [
      ['kurta', 'Panjabi / Kurta'],
      ['tshirt', 'T-Shirt'],
    ]) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = `cust-pill${cfg.style === val ? ' active' : ''}`;
      b.textContent = label;
      b.addEventListener('click', () => applyConfig({ style: val }));
      pillWrap.appendChild(b);
    }
    styleRow.appendChild(pillWrap);
    bodyEl.appendChild(styleRow);

    // Color swatch groups
    const addSwatchRow = (key, label) => {
      const row = document.createElement('div');
      row.className = 'cust-row';
      const lbl = document.createElement('span');
      lbl.className = 'cust-label';
      lbl.textContent = label;
      row.appendChild(lbl);

      const swWrap = document.createElement('div');
      swWrap.className = 'cust-swatches';
      for (const opt of PALETTES[key]) {
        const sw = document.createElement('button');
        sw.type = 'button';
        sw.className = `cust-swatch${cfg[key] === opt.hex ? ' active' : ''}`;
        sw.style.background = opt.hex;
        sw.title = opt.name;
        sw.setAttribute('aria-label', `${label}: ${opt.name}`);
        sw.addEventListener('click', () => applyConfig({ [key]: opt.hex }));
        swWrap.appendChild(sw);
      }
      row.appendChild(swWrap);
      bodyEl.appendChild(row);
    };

    addSwatchRow('top', 'Top Color');
    addSwatchRow('bottom', 'Trousers');
    addSwatchRow('skin', 'Skin Tone');
    addSwatchRow('hair', 'Hair');
    if (cfg.jhola) addSwatchRow('bag', 'Jhola Bag');

    // Accessories toggles
    const accRow = document.createElement('div');
    accRow.className = 'cust-row';
    accRow.innerHTML = '<span class="cust-label">Accessories</span>';
    const accWrap = document.createElement('div');
    accWrap.className = 'cust-pills';

    const gBtn = document.createElement('button');
    gBtn.type = 'button';
    gBtn.className = `cust-pill${cfg.glasses ? ' active' : ''}`;
    gBtn.textContent = `Glasses: ${cfg.glasses ? 'On' : 'Off'}`;
    gBtn.addEventListener('click', () => applyConfig({ glasses: !cfg.glasses }));

    const jBtn = document.createElement('button');
    jBtn.type = 'button';
    jBtn.className = `cust-pill${cfg.jhola ? ' active' : ''}`;
    jBtn.textContent = `Jhola Bag: ${cfg.jhola ? 'On' : 'Off'}`;
    jBtn.addEventListener('click', () => applyConfig({ jhola: !cfg.jhola }));

    accWrap.appendChild(gBtn);
    accWrap.appendChild(jBtn);
    accRow.appendChild(accWrap);
    bodyEl.appendChild(accRow);
  }

  function open(cb = null) {
    afterCloseCb = typeof cb === 'function' ? cb : null;
    openFlag = true;
    cfg = { ...DEFAULT_AVATAR, ...character.getConfig() };
    renderControls();
    document.body.classList.add('customizer-open');
    if (panelEl) panelEl.classList.add('open');
    onOpen?.();
    return true;
  }

  function close() {
    if (!openFlag) return false;
    openFlag = false;
    document.body.classList.remove('customizer-open');
    if (panelEl) panelEl.classList.remove('open');
    onClose?.();
    const cb = afterCloseCb;
    afterCloseCb = null;
    if (cb) cb();
    return true;
  }

  function randomize() {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)].hex;
    return applyConfig({
      style: Math.random() > 0.35 ? 'kurta' : 'tshirt',
      top: pick(PALETTES.top),
      bottom: pick(PALETTES.bottom),
      skin: pick(PALETTES.skin),
      hair: pick(PALETTES.hair),
      bag: pick(PALETTES.bag),
      glasses: Math.random() > 0.35,
      jhola: Math.random() > 0.2,
    });
  }

  doneBtn?.addEventListener('click', () => close());
  randBtn?.addEventListener('click', () => randomize());
  hudAvatarBtn?.addEventListener('click', () => {
    if (openFlag) close();
    else open();
  });

  window.addEventListener('keydown', (e) => {
    if (openFlag && e.code === 'Escape') {
      e.stopImmediatePropagation();
      close();
    }
  });

  return {
    open,
    close,
    applyConfig,
    randomize,
    isOpen: () => openFlag,
    getConfig: () => ({ ...cfg }),
  };
}
