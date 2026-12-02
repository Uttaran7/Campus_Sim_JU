export const CAMPUS_ID = 'main';

// Origin: center of Main Playground (local metres: +x east, +z south)
export const LAT0 = 22.49753;
export const LON0 = 88.37221;
export const KX = 111320 * Math.cos((LAT0 * Math.PI) / 180);
export const KZ = 110574;

export function proj(lat, lon) {
  return [(lon - LON0) * KX, -(lat - LAT0) * KZ];
}

export function unproj(x, z) {
  return [LAT0 - z / KZ, LON0 + x / KX];
}

export const BOUNDS = {
  core: { s: 22.4940, w: 88.3665, n: 22.5050, e: 88.3765 },
  outer: { s: 22.4840, w: 88.3560, n: 22.5150, e: 88.3870 },
};

export const LANDMARKS = [
  { id: 'oat', name: 'OAT (Open Air Theatre)', lat: 22.501862, lon: 88.371191 },
  { id: 'jheel_par', name: 'Jheel Par', lat: 22.49888145362913, lon: 88.37254822595249 },
  { id: 'gandhi_bhavan', name: 'Gandhi Bhavan', lat: 22.49965953874815, lon: 88.37098391312765, wayId: 363679735 },
  { id: 'teqip', name: 'TEQIP Building', lat: 22.499116, lon: 88.370424, wayId: 119066528 },
  { id: 'aurobindo_bhavan', name: 'Aurobindo Bhavan', lat: 22.496599, lon: 88.372312, wayId: 119068224 },
  { id: 'main_playground', name: 'Main Playground', lat: 22.497526, lon: 88.372206, wayId: 398561051 },
  { id: 'green_zone', name: 'Green Zone', lat: 22.498576, lon: 88.370649 },
  { id: 'subarna_jayanti', name: 'Subarna Jayanti Bhavan', lat: 22.500853130820946, lon: 88.36997215552472, wayId: 119065880 },
  { id: 'central_library', name: 'Central Library', lat: 22.498778, lon: 88.371431, wayId: 820917787 },
  { id: 'blue_earth_workshop', name: 'Blue Earth Workshop', lat: 22.49778690399179, lon: 88.37103140976477, wayId: 119067390 },
];

export const IS_TOUCH =
  typeof window !== 'undefined' &&
  (('ontouchstart' in window) || (navigator.maxTouchPoints || 0) > 0) &&
  window.matchMedia('(pointer: coarse)').matches;

export const QUALITY_PRESETS = {
  low: {
    dpr: IS_TOUCH ? 1.5 : 1,
    maxPixels: 1_000_000,
    shadowSize: 1024,
    shadowRefresh: 3,
    detail: 0.45,
  },
  medium: {
    dpr: 2,
    maxPixels: IS_TOUCH ? 1_600_000 : 2_300_000,
    shadowSize: 2048,
    shadowRefresh: 2,
    detail: 0.7,
  },
  high: {
    dpr: 2,
    maxPixels: IS_TOUCH ? 2_000_000 : 3_700_000,
    shadowSize: IS_TOUCH ? 2048 : 4096, // Never allocate 4096 shadow maps on phones
    shadowRefresh: 1,
    detail: 1.0,
  },
};

export function getInitialQualityKey() {
  try {
    const saved = localStorage.getItem('ju_quality_preset');
    if (saved && QUALITY_PRESETS[saved]) return saved;
  } catch {
    // ignore storage restrictions
  }
  return IS_TOUCH ? 'medium' : 'high';
}
