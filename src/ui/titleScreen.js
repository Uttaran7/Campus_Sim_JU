export function createTitleScreen({ onStart, onOpenCustomizer }) {
  const el = document.getElementById('title-screen');
  const exploreBtn = document.getElementById('title-explore-btn');
  const customizeBtn = document.getElementById('title-customize-btn');

  const autoStart = new URLSearchParams(window.location.search).has('autostart');
  let active = !autoStart;

  function syncUi() {
    document.body.classList.toggle('title-active', active);
    if (el) el.classList.toggle('hidden', !active);
  }
  syncUi();

  function startGame() {
    if (!active) return false;
    active = false;
    syncUi();
    onStart?.();
    return true;
  }

  function showTitle() {
    active = true;
    syncUi();
  }

  function setTemporarilyHidden(hidden) {
    if (el) el.classList.toggle('temp-hidden', !!hidden);
  }

  exploreBtn?.addEventListener('click', () => startGame());
  customizeBtn?.addEventListener('click', () => {
    setTemporarilyHidden(true);
    onOpenCustomizer?.(() => {
      setTemporarilyHidden(false);
    });
  });

  window.addEventListener('keydown', (e) => {
    if (active && el && !el.classList.contains('temp-hidden') && e.code === 'Enter') {
      startGame();
    }
  });

  return {
    startGame,
    showTitle,
    setTemporarilyHidden,
    isActive: () => active,
  };
}
