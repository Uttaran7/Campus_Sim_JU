export function createPlaceBanner({ onOpenPhoto } = {}) {
  const bannerEl = document.getElementById('place-banner');
  const titleEl = document.getElementById('place-banner-title');
  const subEl = document.getElementById('place-banner-sub');

  const SUBTITLES = {
    'Aurobindo Bhavan': 'Central Administrative Building · Heritage Wing',
    'FETSU Union Room': 'Table Tennis, Carrom & Student Union Hall',
    'Main Playground': '5v5 Pickup Football & Penalty Shootout',
    'Green Zone': 'Neem Grove · Adda, Smoke & Campus Politics',
    'Jheel Par': 'Campus Lakefront Walkway & Benches',
    'Open Air Theatre (OAT)': 'Cultural Heart of Jadavpur University · Live Band',
    'OAT (Open Air Theatre)': 'Cultural Heart of Jadavpur University · Live Band',
    'Central Library': 'Main Reading Hall & Digital Repository',
    'TEQIP Building': 'Engineering & Research Annex',
    'Gandhi Bhavan': 'Culture, Seminars & Student Gatherings',
    'Subarna Jayanti Bhavan': 'Golden Jubilee Academic Complex',
    'Blue Earth Workshop': 'Student Architecture & Maker Courtyard',
    'Milan Da Canteen': 'Hot Matir Bhar Cha & Singara Counter',
  };

  let lastShown = 'FETSU Union Room';
  let currentBannerPlace = 'FETSU Union Room';
  let hideTimer = null;
  let lastTriggerTime = 0;

  function show(name) {
    if (!bannerEl || !titleEl) return;
    currentBannerPlace = name;
    if (titleEl) titleEl.textContent = name;
    const baseSub = SUBTITLES[name] || 'Jadavpur University Main Campus';
    if (subEl) subEl.textContent = `${baseSub} · Click to view info & photo`;
    bannerEl.classList.add('visible');
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      bannerEl.classList.remove('visible');
    }, 3500);
  }

  bannerEl?.addEventListener('click', () => {
    if (currentBannerPlace && onOpenPhoto) {
      onOpenPhoto(currentBannerPlace);
    }
  });

  function check(placeName) {
    if (!placeName || placeName.startsWith('Jadavpur University')) {
      lastShown = placeName;
      return;
    }
    if (placeName !== lastShown) {
      const now = performance.now();
      lastShown = placeName;
      if (now - lastTriggerTime > 450) {
        lastTriggerTime = now;
        show(placeName);
      }
    }
  }

  return { check, show };
}
