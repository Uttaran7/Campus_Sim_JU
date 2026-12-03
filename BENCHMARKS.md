# Frame-Time & Asset Benchmarks

Targets:
- Spawn view (High desktop, dpr 2): `<= 10.0 ms/frame` (~60 fps)
- Whole scene at spawn: `~100–150` draw calls, `~1–2M` triangles
- `gl.getError() === 0` and `0` console errors

| Phase | Description | Preset / DPR | Frame Time (ms) | Draw Calls | Triangles | GL Error | Notes |
|---|---|---|---:|---:|---:|---:|---|
| Phase 4 | Terrain + land cover + 64 chunked building meshes + facade shader | High / 2 (1280×800, 3.70M px) | 2.04 | 21 | 168,790 | 0 | Initial 5,334-building bake; 0 errors |
| Option A | Strictly JU Main Campus (81 buildings, 712 trees, 14k grass tufts, boundary wall, props, photo-matched Aurobindo Bhavan, cloud sky, HDR post) | High / 2 (1280×800, 3.70M px) | 3.02 | 19 | 357,661 | 0 | Aurobindo Bhavan: 10,358 tris / 2 calls; 0 console/network errors |
| Milestone 2 | Third-person JU student + bicycle + 5v5 football + 31 seated NPCs + 5 Green Zone adda circles + minimap/full map + procedural Web Audio | High / 2 (1280×800, 3.70M px) | 3.29 | 49 | 383,119 | 0 | Verified WASD/Arrows, bike toggle, Green Zone adda dialogue/smoke, full map; 0 errors |
| Milestones 3 & 4 | All 10 hand-modelled JU landmarks + sculpted damped character + Bengali lyrics title screen + live 3D Customizer + Cloudflare Pages `dist/` build | High / 2 (1280×800, 3.70M px) | 3.23 | 37 | 393,689 | 0 | Verified all 10 landmarks, title screen, live customizer, `npm run build`; 0 console/network errors |
| Road Life & Pets | Added 110 instanced walking JU students (pairs + solo) + 12 interactive campus dogs & cats (`E` Pet / `F` Treat + follow AI + bark/meow audio) | High / 2 (1280×800, 3.70M px) | 3.23 | 49 | 774,067 | 0 | Verified Bhulu pet/treat/follow, campus avenue strollers, `npm run build`; 0 errors |
| Canteen Cha, OAT Jam & Monsoon | Added Milan Da Canteen & Aurobindo Tea/Roll counters + held Cha/Singara/Roll props (`E`/`F`), OAT acoustic stage spotlights & guitar loop (`E`), and Kalbaishakhi Monsoon 3D rain, storm sky, lightning & thunder (`V` / button) | High / 2 (1280×800, 3.70M px) | 2.75 (2.71 monsoon) | 50 (55 monsoon) | 774,499 (782,523 monsoon) | 0 | Verified Milan Da Cha counter, held Matir Bhar cup, OAT dusk jam spotlights, 650-streak rain + storm sky, `npm run build`; 0 errors |
| Vendors, Toss/Finish & Crowd Chatter | Added `F` 3-sip finish + `Q`/touch Toss for held Cha/Singara/Roll, animated vendors (`ladle`/`tawa`) at all 3 stalls + AC Canteen east plaza repositioning, 220 walking students (pairs, trios, solo) & formant crowd chatter SFX | High / 2 (1280×800, 3.70M px) | 6.38 (6.47 monsoon) | 50 (51 monsoon) | 1,117,747 (1,125,547 monsoon) | 0 | Verified 3x sip + `Q` toss, Milan Da & Roll-wala Dada unobstructed, 220 students, `npm run build`; 0 errors |
| FETSU Union Room, Mini-Games, OAT Live Band & Postcards | Flipped Aurobindo Bhavan South portico (`180°`), added walk-in FETSU Union Room (7 NPCs) + front spawn, TT/Carrom/Penalty mini-games, 4-piece OAT band + 66 vibing fans, 1.0–5.5× zoomable fast-travel map, 7-stamp Passport & Photo Postcards | High / 2 (1280×800, 3.70M px) | 2.67 (2.67 monsoon) | 58 (59 monsoon) | 1,143,007 (1,152,423 monsoon) | 0 | Verified spawn/interior/mini-games/OAT night flashlights/map zoom/fast-travel/postcards/passport, `npm run build`; 0 errors |
