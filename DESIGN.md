# Jadavpur University (Main Campus) — 3D Campus Simulator (`DESIGN.md`)

Single source of truth checked by every phase.

---

## 1. Identity & Title Screen

- **Title:** `যাদবপুর বিশ্ববিদ্যালয় · JADAVPUR UNIVERSITY`
- **Subtitle / Lyrics on Title Screen:**
  ```
  জানি এখানেই
  এই যাদবপুরের গায়ে
  কত বয়স মিশে যায়

  তোমার বিদেশ জুড়ে নাম
  কলকাতার অভিমান
  ```
- **Legal & Unofficial Note:** Clearly marked as an unofficial student/community 3D campus experience (`© OpenStreetMap contributors`). No official university seal, no copied Stanford Simulator code/shaders/assets/data/UI.
- **UI Typography & Style:** Open-source Bengali + Latin pairing (`Noto Serif Bengali` + `Plus Jakarta Sans` / system fallback via OFL), one primary panel surface, opacity-based hierarchy, unified Settings panel.

---

## 2. Step 0 User Brief & Art Direction

- **Campus:** Jadavpur University (Main Campus, 188 Raja S.C. Mallick Road, Jadavpur, Kolkata 700032). *(Salt Lake Campus deferred for a future v2 update; engine keeps campus packs cleanly separated under `data/pack/<campusId>/` so Salt Lake can be swapped in behind an animated Campus Bus transition later.)*
- **User's Look & Feel (verbatim):**
  > "Look and feel should be similar to the stanfordsimulator (the standford campus) and note it is in India, so warm temperatures, sunny"
- **Our Reading (Palette, Light & Mood):**
  - **Mood:** Warm, humid-sunny South Kolkata academic afternoon (~4:00 PM default), bright tropical sky fading into warm golden-cream horizon haze, lively student *adda* atmosphere under dense banyan/neem shade trees.
  - **Solar Path & Two-Tone Lighting:** Computed for Kolkata latitude (`22.50° N`, default `~16:00` WSW sun at ~28° elevation in Milestone 1, expanding to a full day-night keyframe table in Milestone 2). Warm sun tint `(1.02, 0.96, 0.86)`, hue-preserving cool-teal sky shade `(0.40, 0.50, 0.64)` (never grey or lavender), warm sandstone/terracotta ground bounce `(0.11, 0.08, 0.04)`, smooth horizon fog seamlessly matching sky dome.
  - **Campus Palette (Hexes):**
    - Heritage & Administrative Plaster (e.g. Aurobindo Bhavan, older halls): Base `#e3d3b4` -> Top `#f3e8d0`, Plinth `#b8a991`, Trim `#f7f1e3`, Terracotta/Red-oxide Accent `#9e4733`
    - Academic Concrete & Stucco (TEQIP, Central Library, departments): Base `#d5cfc2` -> Top `#eae4d8`, Trim `#f2ede2`, Window Glass `#26323a`
    - Industrial / Workshop (Blue Earth Workshop): Weathered Masonry `#c9b8a1` -> `#ddd1be`, Corrugated/Slate Roof `#5b636b`, Steel/Blue Trim `#3c6282`
    - South Kolkata Neighborhood Horizon (5 deterministic pastel plaster variants): `#e8dcc6`, `#dfbfa8`, `#dfc992`, `#d0d8cc`, `#dcd4c8` with darker concrete/terracotta roofs `#7c746b` / `#8f513f`
    - Ground & Nature: Campus Grass `#6f9946`, Main Playground Turf `#789e47` + Worn Red-Earth Patches `#b59369`, Asphalt Roads `#55585e`, Concrete Walks `#c9c2b2`, Jheel Water `#3d7876`, Tropical Canopy `#3f7a38`..`#6fa34b`, Seasonal Krishnachura Accent `#d94b2b`

---

## 3. Coordinate Projection, Origin & Bounds

- **World Origin `(0, 0, 0)`:** Center of Main Playground (`LAT0 = 22.49753`, `LON0 = 88.37221`)
- **Projection (`+x` east, `+z` south, `+y` up):**
  - `KX = 111320 * cos(radians(LAT0))` (~`102850.6` m/deg)
  - `KZ = 110574` m/deg
  - `proj(lat, lon) = ((lon - LON0) * KX, -(lat - LAT0) * KZ)`
- **Campus Boundary Polygon:** OSM `way 119068217` (`22.4955..22.5038`, `88.3689..88.3737`)
- **Core Walkable Bounds:** `S = 22.4940, W = 88.3665, N = 22.5050, E = 88.3765` (~1.03 × 1.22 km)
- **Outer Horizon Bounds:** `S = 22.4840, W = 88.3560, N = 22.5150, E = 88.3870` (~3.19 × 3.43 km)
- **Spawn Location:** Front of **Aurobindo Bhavan** (`way 119068224` north forecourt, facing Aurobindo Bhavan's front facade with Main Playground adjacent).

---

## 4. The 10 Landmarks (Most Important First)

| # | Name | ID | Source Coordinates | OSM Match / Notes |
|---:|---|---|---|---|
| 1 | **OAT (Open Air Theatre)** | `oat` | `22.501862, 88.371191` | Open-air amphitheatre zone near north-central campus |
| 2 | **Jheel Par** | `jheel_par` | `22.498881, 88.372548` | Campus pond & lakeside walkway; match nearest `natural=water` polygon or synthesize Jheel basin |
| 3 | **Gandhi Bhavan** | `gandhi_bhavan` | `22.499660, 88.370984` | OSM `way 363679735` (unnamed in OSM — override name) |
| 4 | **TEQIP Building** | `teqip` | `22.499116, 88.370424` | OSM `way 119066528` (`TEQIP Building`) |
| 5 | **Aurobindo Bhavan** | `aurobindo_bhavan` | `22.496599, 88.372312` | OSM `way 119068224` (`Aurobindo Bhavan`, 3 levels) — **Spawn Landmark** |
| 6 | **Main Playground** | `main_playground` | `22.497526, 88.372206` | OSM `way 398561051` (`Jadavpur University Playground`) |
| 7 | **Green Zone** | `green_zone` | `22.498576, 88.370649` | Shaded student adda zone near TEQIP / Central Library / Gate 3 |
| 8 | **Subarna Jayanti Bhavan** | `subarna_jayanti` | `22.500853, 88.369972` | OSM `way 119065880` / `way 119065883` (verify geometry & override name) |
| 9 | **Central Library** | `central_library` | `22.498778, 88.371431` | OSM `way 820917787` (`Jadavpur University Central Library`, 3 levels) |
| 10 | **Blue Earth Workshop** | `blue_earth_workshop` | `22.497787, 88.371031` | OSM `way 119067390` (mislabelled `"Indoor Stadium"` in OSM — override name) |

---

## 5. Controls, Gameplay & Campus Rituals

- **Movement:** Both `W/A/S/D` and `ArrowUp / ArrowDown / ArrowLeft / ArrowRight`, `Shift` to sprint.
- **Context Action (`E`):**
  - Press `E` anywhere to mount/dismount bicycle (`Space`/`B` for bell).
  - When next to a Green Zone student circle, `E` switches to `[E] Join Adda & Smoke`: player sits in the circle with a stylized cigarette (ember + smoke curls) and engages in **witty, lighthearted Banglish campus-politics conversations** (`1–4` / click/tap), pure free-roam with no counter.
- **Ambient Rituals:**
  - Continuous 5v5 student football match inside **Main Playground** (spectator-only).
  - Several groups of seated students sitting near the Main Playground perimeter and inside the **Green Zone**.
- **Audio:** Subtle procedural Web Audio ambiance (bicycle bell, breeze/birds, distant football & Green Zone murmur) with mute toggle.
- **Customizer:** JU student customizer (kurta/tee/hoodie, *jhola*/backpack, hair, skin tone, glasses) saved in `localStorage`.

---

## 6. Devices, Hosting & Performance Budgets

- **Phones:** **Yes** — touch controls (left thumbstick, right drag look, pinch zoom, action buttons), wider portrait FOV (`55° -> ~75°`), safe-area HUD insets, `webglcontextlost` recovery, and mobile memory caps (`<= 2048` shadow map, `<= 2.0M` scene pixels, half-res canvases).
- **Host:** **Cloudflare Pages** (static `dist/` bundle with content-hashed assets + `_headers` + gzip data packs).
- **Performance Budgets:**
  - Spawn view on High desktop (dpr 2): `<= 10 ms/frame` (~60 fps), ~100–150 draw calls, ~1–2 M triangles.
  - Any single feature/change: `<= ~0.5 ms`.
  - Landmarks: `<= 20k` triangles and `<= 3` draw calls each.
  - First load wire size: `<= ~3–5 MB`.
  - Zero `sin()` hashes in hot fragment shaders (use 512×512 value-noise texture via `texelFetch`).
  - `renderer.getContext().getError() === 0` and 0 console errors.
