# যাদবপুর বিশ্ববিদ্যালয় · Jadavpur University Main Campus Simulator

Interactive 1:1 3D walkable simulator of **Jadavpur University (Main Campus, Kolkata)** built with Three.js, custom GLSL shaders, OpenStreetMap campus geometry, spatial Web Audio, and zero external runtime CDNs.

> Unofficial student/community 3D campus project · Map data © OpenStreetMap contributors.

## Controls

- **Move / Look:** `WASD` or `Arrow Keys` to walk, `Shift` to sprint, drag canvas (or double-click) to look around, scroll to zoom
- **Context Action (`E`):** Mount/park bicycle, join Green Zone *Adda*, order hot *Matir Bhar Cha*, pet campus dogs/cats, or toggle the **OAT** stage acoustic jam
- **Snacks / Treats (`F`):** Order Singaras / Egg Roll at stalls, give Parle-G biscuits / fish treats to pets, or sip/eat held items (`3` uses per item)
- **Toss Item (`Q`):** Discard finished/unwanted Cha *bhar* or snack wrap into the dustbin
- **Bicycle Bell (`Space` / `B`):** Ring brass bicycle bell while riding
- **Monsoon Weather (`V`):** Toggle Kolkata *Kalbaishakhi* storm (rain streaks, storm clouds, sheet lightning & thunder)
- **Map & Customizer:** `M` for full campus map, `C` (or **Avatar** button) for live 3D student customizer, `R` to reset to Aurobindo Bhavan

## Local Development

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:4173/`.

## Deploying to Cloudflare Pages

Build the static bundle cleanly into `dist/`:

```bash
npm run build
```

When connecting this GitHub repository to **Cloudflare Pages**:
- **Framework preset:** `None`
- **Build command:** `npm run build`
- **Build output directory:** `dist`
- **Root directory:** `/`

Or deploy directly with Wrangler:

```bash
npx wrangler pages deploy dist --project-name ju-campus
```
