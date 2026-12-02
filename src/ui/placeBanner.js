export function createPlaceBanner() {
  const bannerEl = document.getElementById('place-banner');
  const titleEl = document.getElementById('place-banner-title');
  const subEl = document.getElementById('place-banner-sub');

  const SUBTITLES = {
    'Aurobindo Bhavan': 'Central Administrative Building · Heritage Wing',
    'Main Playground': '5v5 Pickup Football & Concrete Hangout Benches',
    'Green Zone': 'Neem Grove · Adda, Smoke & Campus Politics',
    'Jheel Par': 'Campus Lakefront Walkway & Benches',
    'Open Air Theatre (OAT)': 'Cultural Heart of Jadavpur University',
    'Central Library': 'Main Reading Hall & Digital Repository',
    'TEQIP Building': 'Engineering & Research Annex',
    'Gandhi Bhavan': 'Culture, Seminars & Student Gatherings',
    'Subarna Jayanti Bhavan': 'Golden Jubilee Academic Complex',
    'Blue Earth Workshop': 'Student Architecture & Maker Courtyard',
  };

  let lastShown = 'Aurobindo Bhavan';
  let hideTimer = null;
  let lastTriggerTime = 0;

  function show(name) {
    if (!bannerEl || !titleEl) return;
    if (titleEl) titleEl.textContent = name;
    if (subEl) subEl.textContent = SUBTITLES[name] || 'Jadavpur University Main Campus';
    bannerEl.classList.add('visible');
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(() => {
      bannerEl.classList.remove('visible');
    }, 2600);
  }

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
