const STORAGE_KEY = 'ju_campus_passport_v1';

export const PASSPORT_STAMPS = [
  { id: 'cha', title: "Milan Da's Cha", detail: 'Order Matir Bhar Cha at a campus stall' },
  { id: 'adda', title: 'Green Zone Adda', detail: 'Join a political adda circle at Green Zone' },
  { id: 'pet', title: 'Campus Friend', detail: 'Pet or give a treat to Bhulu or a campus cat' },
  { id: 'tt', title: 'Union TT Rally', detail: 'Play Table Tennis inside FETSU Union Room' },
  { id: 'carrom', title: 'Carrom Board', detail: 'Strike a Carrom board inside FETSU Union Room' },
  { id: 'penalty', title: 'Playground Goal', detail: 'Take penalties on Main Playground' },
  { id: 'oat', title: 'OAT Live Band', detail: 'Catch the live student band at OAT' },
];

export function createCampusPassport({ onUnlock } = {}) {
  const btn = document.getElementById('passport-btn');
  const panel = document.getElementById('passport-panel');
  const closeBtn = document.getElementById('passport-close-btn');
  const listEl = document.getElementById('passport-list');
  const summaryEl = document.getElementById('passport-summary');

  const unlocked = new Set();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      for (const id of JSON.parse(raw)) unlocked.add(id);
    }
  } catch {
    // ignore storage errors
  }

  let openState = false;

  function render() {
    const count = unlocked.size;
    const total = PASSPORT_STAMPS.length;
    if (btn) btn.textContent = `Passport ${count}/${total}`;
    if (summaryEl) {
      summaryEl.textContent = count === total
        ? 'All 7 JU Main Campus memories collected!'
        : `${count} of ${total} campus stamps collected`;
    }
    if (!listEl) return;
    listEl.innerHTML = '';
    for (const st of PASSPORT_STAMPS) {
      const done = unlocked.has(st.id);
      const row = document.createElement('div');
      row.className = `passport-item${done ? ' done' : ''}`;
      row.innerHTML = `<span class="passport-check">${done ? '✓' : '○'}</span><div><div class="passport-title">${st.title}</div><div class="passport-detail">${st.detail}</div></div>`;
      listEl.appendChild(row);
    }
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify([...unlocked]));
    } catch {
      // ignore
    }
  }

  function unlock(id) {
    const stamp = PASSPORT_STAMPS.find((s) => s.id === id);
    if (!stamp || unlocked.has(id)) return null;
    unlocked.add(id);
    persist();
    render();
    onUnlock?.(stamp);
    return stamp;
  }

  function setOpen(flag) {
    openState = !!flag;
    panel?.classList.toggle('open', openState);
    if (openState) render();
    return openState;
  }

  function toggle() {
    return setOpen(!openState);
  }

  btn?.addEventListener('click', toggle);
  closeBtn?.addEventListener('click', () => setOpen(false));
  window.addEventListener('keydown', (e) => {
    if (openState && e.code === 'Escape' && !e.repeat) {
      e.stopImmediatePropagation();
      setOpen(false);
    }
  });

  render();

  return {
    unlock,
    toggle,
    setOpen,
    isOpen: () => openState,
    getState: () => ({
      open: openState,
      unlocked: [...unlocked],
      total: PASSPORT_STAMPS.length,
    }),
  };
}
