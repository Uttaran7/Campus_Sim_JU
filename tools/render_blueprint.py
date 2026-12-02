#!/usr/bin/env python3
"""
Generates a top-down architectural blueprint SVG (labs/campus_blueprint.svg)
and interactive HTML zoom/hover viewer (labs/blueprint.html) from data/world.json.
"""
import html
import json
import math
import pathlib

from config import unproj

ROOT = pathlib.Path(__file__).resolve().parent.parent
WORLD_PATH = ROOT / "data" / "world.json"
SVG_OUT = ROOT / "labs" / "campus_blueprint.svg"
HTML_OUT = ROOT / "labs" / "blueprint.html"

W, H = 1740, 1980
SCALE = 1.85
ORIGIN_SX = 875.0   # world x=0
ORIGIN_SY = 1420.0  # world z=0


def to_svg(x: float, z: float) -> tuple[float, float]:
    return (ORIGIN_SX + x * SCALE, ORIGIN_SY + z * SCALE)


def pts_attr(ring) -> str:
    return " ".join(f"{to_svg(p[0], p[1])[0]:.1f},{to_svg(p[0], p[1])[1]:.1f}" for p in ring)


def short_building_label(name: str) -> str:
    replacements = {
        "Department of ": "Dept. ",
        "Department": "Dept.",
        "Engineering": "Engg.",
        "Jadavpur University ": "",
        "AC Canteen (Amenity Centre Canteen)": "AC Canteen",
        "Dr. Triguna Sen Auditorium": "Triguna Sen Aud.",
        "Nano Device Simulation Laboratory": "Nano Device Lab",
        "School of Cognitive Science": "Cognitive Science",
        "Pharmaceutical Technology": "Pharma Tech",
        "Institute of Chemical Engineers": "Inst. Chem. Engrs.",
        "Doeacc Society": "DOEACC",
    }
    out = name
    for k, v in replacements.items():
        out = out.replace(k, v)
    return out


def main():
    world = json.loads(WORLD_PATH.read_text(encoding="utf-8"))
    SVG_OUT.parent.mkdir(parents=True, exist_ok=True)

    parts = []
    parts.append(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">')
    parts.append("""
  <defs>
    <style>
      .title { font: 700 28px "SF Pro Display", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: #f8fafc; letter-spacing: 0.06em; }
      .sub { font: 500 15px "SF Mono", Menlo, monospace; fill: #93c5fd; }
      .grid-lbl { font: 500 12px "SF Mono", Menlo, monospace; fill: #47688a; }
      .bldg-lbl { font: 600 10.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: #cbd5e1; text-anchor: middle; }
      .gate-lbl { font: 700 11.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: #fecaca; }
      .pin-num { font: 800 13px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: #0f172a; text-anchor: middle; dominant-baseline: central; }
      .call-title { font: 700 14px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: #fef3c7; }
      .call-sub { font: 500 11px "SF Mono", Menlo, monospace; fill: #cbd5e1; }
      .leg-h { font: 700 16px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: #f8fafc; letter-spacing: 0.04em; }
      .leg-t { font: 500 12.5px -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; fill: #e2e8f0; }
      .leg-m { font: 500 11.5px "SF Mono", Menlo, monospace; fill: #94a3b8; }
    </style>
  </defs>
""")

    # Blueprint background
    parts.append(f'  <rect width="{W}" height="{H}" fill="#0c1928" />')

    # 100m coordinate grid across map region
    for gx in range(-400, 300, 100):
        sx, _ = to_svg(gx, 0)
        parts.append(f'  <line x1="{sx:.1f}" y1="110" x2="{sx:.1f}" y2="{H - 60}" stroke="#162d45" stroke-width="1" stroke-dasharray="4 4" />')
        parts.append(f'  <text x="{sx + 4:.1f}" y="{H - 42}" class="grid-lbl">{gx:+d}m E</text>')
    for gz in range(-700, 300, 100):
        _, sy = to_svg(0, gz)
        parts.append(f'  <line x1="30" y1="{sy:.1f}" x2="1280" y2="{sy:.1f}" stroke="#162d45" stroke-width="1" stroke-dasharray="4 4" />')
        parts.append(f'  <text x="34" y="{sy - 5:.1f}" class="grid-lbl">{-gz:+d}m N</text>')

    # Campus perimeter boundary fill & stroke
    cb = world.get("campusBoundary", [])
    if cb:
        parts.append(f'  <polygon points="{pts_attr(cb)}" fill="#12273d" stroke="#38bdf8" stroke-width="3" />')

    # Areas (pitches, water, wood, grass)
    for a in world.get("areas", []):
        k = a["kind"]
        pts = pts_attr(a["outer"])
        if k == "pitch":
            fill, stroke, sw = "#174234", "#34d399", "2"
        elif k == "water":
            fill, stroke, sw = "#145369", "#38bdf8", "2"
        elif k == "wood":
            fill, stroke, sw = "#173629", "#2dd4bf", "1"
        else:
            fill, stroke, sw = "#153030", "#2c5f4e", "1"
        parts.append(f'  <polygon points="{pts}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" />')

    # Roads & paths
    for r in world.get("roads", []):
        p_str = pts_attr(r["pts"])
        sw = max(1.5, r["width"] * SCALE * 0.72)
        if r["surface"] == "asphalt":
            col = "#475569"
        elif r["surface"] == "campus_road":
            col = "#526c88"
        else:
            col = "#364f6b"
        parts.append(f'  <polyline points="{p_str}" fill="none" stroke="{col}" stroke-width="{sw:.1f}" stroke-linecap="round" stroke-linejoin="round" />')

    # Main Playground pitch line markings
    x0, y0 = to_svg(-44, -56)
    x1, y1 = to_svg(44, 56)
    cxp, cyp = to_svg(0, 0)
    parts.append(f'  <rect x="{x0:.1f}" y="{y0:.1f}" width="{x1-x0:.1f}" height="{y1-y0:.1f}" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.5" />')
    parts.append(f'  <line x1="{x0:.1f}" y1="{cyp:.1f}" x2="{x1:.1f}" y2="{cyp:.1f}" stroke="rgba(255,255,255,0.45)" stroke-width="1.5" />')
    parts.append(f'  <circle cx="{cxp:.1f}" cy="{cyp:.1f}" r="{9.15*SCALE:.1f}" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="1.5" />')

    # Buildings (render non-landmarks first, then highlighted landmarks)
    for b in world.get("buildings", []):
        if b.get("landmarkId"):
            continue
        pts = pts_attr(b["outer"])
        has_name = bool(b.get("name"))
        fill = "#284868" if has_name else "#1d354e"
        stroke = "#7ca4c8" if has_name else "#466c90"
        lat, lon = unproj(b["cx"], b["cz"])
        tip = html.escape(f"{b['name'] or 'Campus Building'} ({b['id']}) · h={b['height']}m · {lat:.5f}, {lon:.5f}")
        parts.append(f'  <polygon class="bldg" data-info="{tip}" points="{pts}" fill="{fill}" stroke="{stroke}" stroke-width="1.3" />')

    # Highlighted building landmarks
    for b in world.get("buildings", []):
        if not b.get("landmarkId"):
            continue
        pts = pts_attr(b["outer"])
        is_built = b["landmarkId"] == "aurobindo_bhavan"
        fill = "#059669" if is_built else "#b45309"
        stroke = "#6ee7b7" if is_built else "#fbbf24"
        lat, lon = unproj(b["cx"], b["cz"])
        tip = html.escape(f"{b['name']} ({b['id']}) · h={b['height']}m · {lat:.5f}, {lon:.5f}")
        parts.append(f'  <polygon class="bldg" data-info="{tip}" points="{pts}" fill="{fill}" fill-opacity="0.88" stroke="{stroke}" stroke-width="2.5" />')

    # Open-air zone landmark circles (#1 OAT, #2 Jheel Par, #7 Green Zone)
    for lm in world.get("landmarks", []):
        if lm["kind"] in ("zone", "water_zone"):
            lx, ly = to_svg(lm["x"], lm["z"])
            r_px = lm["radius"] * SCALE
            parts.append(f'  <circle cx="{lx:.1f}" cy="{ly:.1f}" r="{r_px:.1f}" fill="rgba(245, 158, 11, 0.18)" stroke="#fbbf24" stroke-width="2.2" stroke-dasharray="7 5" />')

    # Subtle labels for key non-landmark named buildings
    for b in world.get("buildings", []):
        if b.get("landmarkId") or not b.get("name"):
            continue
        bx, by = to_svg(b["cx"], b["cz"])
        lbl = html.escape(short_building_label(b["name"]))
        dx = 0
        dy = 0
        if "History" in b["name"]:
            dy = -14
        elif "Aahar" in b["name"]:
            dy = -6
        elif "Institute of Chemical Engineers" in b["name"]:
            dx = 22
            dy = -10
        elif "Doeacc" in b["name"]:
            dy = 12
        parts.append(f'  <text x="{bx + dx:.1f}" y="{by + dy:.1f}" class="bldg-lbl">{lbl}</text>')

    # Gates (highlight named Gates 2, 3, 4 clearly)
    for g in world.get("gates", []):
        gx, gy = to_svg(g["x"], g["z"])
        parts.append(f'  <polygon points="{gx:.1f},{gy-7:.1f} {gx+7:.1f},{gy:.1f} {gx:.1f},{gy+7:.1f} {gx-7:.1f},{gy:.1f}" fill="#fb7185" stroke="#fff1f2" stroke-width="1.5" />')
        if "Gate" in g["name"] and any(d in g["name"] for d in ("2", "3", "4")):
            short_g = g["name"].replace("Jadavpur University ", "")
            parts.append(f'  <text x="{gx - 12:.1f}" y="{gy + 4:.1f}" text-anchor="end" class="gate-lbl">{html.escape(short_g)}</text>')

    # Spawn marker & camera direction cone at Aurobindo Bhavan front
    sp = world["spawn"]
    spx, spy = to_svg(sp["x"], sp["z"])
    # Forward direction in (x, z): (-sin(yaw), -cos(yaw))
    fx = -math.sin(sp["yaw"])
    fz = -math.cos(sp["yaw"])
    cone_len = 26.0
    perp_x, perp_z = -fz * 11.0, fx * 11.0
    c1x, c1y = to_svg(sp["x"] + fx * cone_len + perp_x, sp["z"] + fz * cone_len + perp_z)
    c2x, c2y = to_svg(sp["x"] + fx * cone_len - perp_x, sp["z"] + fz * cone_len - perp_z)
    parts.append(f'  <polygon points="{spx:.1f},{spy:.1f} {c1x:.1f},{c1y:.1f} {c2x:.1f},{c2y:.1f}" fill="rgba(56, 189, 248, 0.35)" stroke="#38bdf8" stroke-width="1.2" />')
    parts.append(f'  <circle cx="{spx:.1f}" cy="{spy:.1f}" r="6" fill="#38bdf8" stroke="#ffffff" stroke-width="2" />')
    parts.append(f'  <rect x="{spx + 14:.1f}" y="{spy - 28:.1f}" width="88" height="21" rx="5" fill="#0c4a6e" stroke="#38bdf8" stroke-width="1.4" />')
    parts.append(f'  <text x="{spx + 58:.1f}" y="{spy - 14:.1f}" text-anchor="middle" style="font:700 11px sans-serif;fill:#e0f2fe">SPAWN VIEW</text>')

    # Callout placement map for the 10 numbered landmarks (zero overlaps!)
    # side: 'left' puts box ending at bx; 'right' puts box starting at bx; 'center' draws badge in-place
    callout_layout = {
        "subarna_jayanti": ("left", 242, 745, "8. Subarna Jayanti Bhavan", "way 119065880 · h=17.5m"),
        "teqip":           ("left", 242, 1080, "4. TEQIP Building", "way 119066528 · h=16.0m"),
        "green_zone":      ("left", 242, 1184, "7. Green Zone (Adda + Smoke)", "zone · r=28m · tree canopy"),
        "blue_earth_workshop": ("left", 242, 1335, "10. Blue Earth Workshop", "way 119067390 · 1946 workshop"),

        "oat":             ("right", 1070, 535, "1. OAT (Open Air Theatre)", "zone · r=24m · tiered stage"),
        "gandhi_bhavan":   ("right", 1070, 985, "3. Gandhi Bhavan", "way 363679735 · auditorium"),
        "central_library": ("right", 1070, 1068, "9. Central Library", "way 820917787 · h=14.5m"),
        "jheel_par":       ("right", 1070, 1152, "2. Jheel Par", "beside Jheel way 119068218"),
        "aurobindo_bhavan":("right", 1070, 1612, "5. Aurobindo Bhavan [BUILT]", "way 119068224 · portico & towers"),

        "main_playground": ("center", 0, 0, "6. Main Playground", "way 398561051 · 5v5 football"),
    }

    for idx_num, lm in enumerate(world.get("landmarks", []), 1):
        lx, ly = to_svg(lm["x"], lm["z"])
        lid = lm["id"]
        is_built = lid == "aurobindo_bhavan"
        pin_col = "#34d399" if is_built else "#fbbf24"
        side, bx, by, title_txt, sub_txt = callout_layout[lid]

        if side == "center":
            parts.append(f'  <rect x="{lx - 96:.1f}" y="{ly + 24:.1f}" width="192" height="44" rx="7" fill="#0f172a" fill-opacity="0.92" stroke="{pin_col}" stroke-width="1.8" />')
            parts.append(f'  <text x="{lx:.1f}" y="{ly + 43:.1f}" text-anchor="middle" class="call-title">{html.escape(title_txt)}</text>')
            parts.append(f'  <text x="{lx:.1f}" y="{ly + 59:.1f}" text-anchor="middle" class="call-sub">{html.escape(sub_txt)}</text>')
        else:
            box_w = 228
            box_h = 44
            rect_x = (bx - box_w) if side == "left" else bx
            rect_y = by - box_h / 2
            anchor_x = bx if side == "left" else bx
            parts.append(f'  <line x1="{lx:.1f}" y1="{ly:.1f}" x2="{anchor_x:.1f}" y2="{by:.1f}" stroke="{pin_col}" stroke-width="1.8" stroke-dasharray="5 4" />')
            parts.append(f'  <rect x="{rect_x:.1f}" y="{rect_y:.1f}" width="{box_w}" height="{box_h}" rx="7" fill="#0f172a" fill-opacity="0.94" stroke="{pin_col}" stroke-width="1.8" />')
            parts.append(f'  <text x="{rect_x + 11:.1f}" y="{rect_y + 18:.1f}" class="call-title">{html.escape(title_txt)}</text>')
            parts.append(f'  <text x="{rect_x + 11:.1f}" y="{rect_y + 35:.1f}" class="call-sub">{html.escape(sub_txt)}</text>')

        parts.append(f'  <circle cx="{lx:.1f}" cy="{ly:.1f}" r="13" fill="{pin_col}" stroke="#0f172a" stroke-width="2.5" />')
        parts.append(f'  <text x="{lx:.1f}" y="{ly:.1f}" class="pin-num">{idx_num}</text>')

    # Header bar (rendered after roads so northern road never draws across title text)
    parts.append('  <rect x="24" y="20" width="1240" height="78" rx="10" fill="#102236" stroke="#1e3a5f" stroke-width="1.5" />')
    parts.append('  <text x="44" y="55" class="title">JADAVPUR UNIVERSITY (MAIN CAMPUS) · BLUEPRINT OVERVIEW</text>')
    parts.append('  <text x="44" y="80" class="sub">OSM Campus Boundary: way 119068217 (~491m E-W × ~915m N-S) · 81 Buildings · 52 Roads · 4 Ponds · 712 Trees · 10 Landmarks</text>')

    # Right-hand Architectural Sidebar (Compass Rose, Scale Bar, Legend & Landmark Status)
    sx0 = 1320
    parts.append(f'  <rect x="{sx0}" y="20" width="396" height="{H - 60}" rx="12" fill="#102236" stroke="#1e3a5f" stroke-width="2" />')

    # Compass Rose
    cx_r, cy_r = sx0 + 320, 92
    parts.append(f'  <circle cx="{cx_r}" cy="{cy_r}" r="42" fill="#0c1928" stroke="#38bdf8" stroke-width="1.5" />')
    parts.append(f'  <polygon points="{cx_r},{cy_r-34} {cx_r+9},{cy_r} {cx_r},{cy_r-8} {cx_r-9},{cy_r}" fill="#fbbf24" />')
    parts.append(f'  <polygon points="{cx_r},{cy_r+34} {cx_r+9},{cy_r} {cx_r},{cy_r+8} {cx_r-9},{cy_r}" fill="#475569" />')
    parts.append(f'  <text x="{cx_r}" y="{cy_r-47}" text-anchor="middle" style="font:800 14px sans-serif;fill:#fbbf24">N</text>')

    # Scale bar (100m)
    sb_len = 100 * SCALE
    parts.append(f'  <text x="{sx0 + 24}" y="58" class="leg-h">BLUEPRINT KEY</text>')
    parts.append(f'  <text x="{sx0 + 24}" y="80" class="leg-m">Scale: 100 metres</text>')
    parts.append(f'  <line x1="{sx0 + 24}" y1="102" x2="{sx0 + 24 + sb_len:.1f}" y2="102" stroke="#f8fafc" stroke-width="4" />')
    parts.append(f'  <line x1="{sx0 + 24}" y1="95" x2="{sx0 + 24}" y2="109" stroke="#f8fafc" stroke-width="2.5" />')
    parts.append(f'  <line x1="{sx0 + 24 + sb_len:.1f}" y1="95" x2="{sx0 + 24 + sb_len:.1f}" y2="109" stroke="#f8fafc" stroke-width="2.5" />')

    # Legend swatches
    ly_cur = 158
    swatches = [
        ("#12273d", "#38bdf8", "JU Boundary Wall (way 119068217)"),
        ("#059669", "#6ee7b7", "Hand-Modelled Landmark [BUILT]"),
        ("#b45309", "#fbbf24", "Planned Landmarks (#1–#4, #6–#10)"),
        ("#284868", "#7ca4c8", "Named Campus Buildings (Procedural)"),
        ("#1d354e", "#466c90", "Other Campus Buildings (81 total)"),
        ("#145369", "#38bdf8", "Campus Ponds & Jheel (4 water areas)"),
        ("#174234", "#34d399", "Main Playground & Pitches"),
        ("#fb7185", "#fff1f2", "Campus Gates (Gates 2, 3, 4)"),
        ("#38bdf8", "#ffffff", "Spawn Point & Initial View"),
    ]
    for fill, stroke, label in swatches:
        parts.append(f'  <rect x="{sx0 + 24}" y="{ly_cur}" width="22" height="16" rx="3" fill="{fill}" stroke="{stroke}" stroke-width="2" />')
        parts.append(f'  <text x="{sx0 + 58}" y="{ly_cur + 13}" class="leg-t">{html.escape(label)}</text>')
        ly_cur += 32

    # Area verification checklist
    ly_cur += 22
    parts.append(f'  <line x1="{sx0 + 20}" y1="{ly_cur}" x2="{sx0 + 376}" y2="{ly_cur}" stroke="#1e3a5f" stroke-width="1.5" />')
    ly_cur += 32
    parts.append(f'  <text x="{sx0 + 24}" y="{ly_cur}" class="leg-h">10 LANDMARKS TO VERIFY</text>')
    ly_cur += 28

    for idx_num, lm in enumerate(world.get("landmarks", []), 1):
        is_built = lm["id"] == "aurobindo_bhavan"
        badge = "[BUILT]" if is_built else "[NEXT]"
        b_col = "#34d399" if is_built else "#fbbf24"
        lat, lon = unproj(lm["x"], lm["z"])
        parts.append(f'  <circle cx="{sx0 + 34}" cy="{ly_cur - 4}" r="11" fill="{b_col}" />')
        parts.append(f'  <text x="{sx0 + 34}" y="{ly_cur - 4}" class="pin-num" style="font-size:11px">{idx_num}</text>')
        parts.append(f'  <text x="{sx0 + 54}" y="{ly_cur}" class="leg-t" style="font-weight:700">{html.escape(lm["name"])} <tspan fill="{b_col}">{badge}</tspan></text>')
        ly_cur += 17
        parts.append(f'  <text x="{sx0 + 54}" y="{ly_cur}" class="leg-m">x={lm["x"]:.1f}m, z={lm["z"]:.1f}m · ({lat:.5f}, {lon:.5f})</text>')
        ly_cur += 27

    # Scope note box at bottom of sidebar
    ly_cur += 14
    parts.append(f'  <rect x="{sx0 + 20}" y="{ly_cur}" width="356" height="190" rx="8" fill="#0c1928" stroke="#334e68" stroke-width="1.5" />')
    notes = [
        "INCLUDED CAMPUS AREA:",
        "• South edge: Aurobindo Bhavan, Gate 2,",
        "  Civil / Chemical / CSE blocks (z = +223m)",
        "• Center: Main Playground, Green Zone,",
        "  Central Library, Jheel Par, TEQIP, Blue Earth",
        "• North: Subarna Jayanti, Pharma, Geology,",
        "  OAT & northern hostels up to z = -692m",
        "• Zero outside Jadavpur city blocks!",
    ]
    ny = ly_cur + 26
    for i, line in enumerate(notes):
        sty = "font:700 13px sans-serif;fill:#7dd3fc" if i == 0 else "font:500 12px sans-serif;fill:#cbd5e1"
        parts.append(f'  <text x="{sx0 + 34}" y="{ny}" style="{sty}">{html.escape(line)}</text>')
        ny += 21

    parts.append("</svg>")
    svg_text = "\n".join(parts)
    SVG_OUT.write_text(svg_text, encoding="utf-8")

    # Standalone interactive HTML wrapper for browser zoom/pan/hover inspection
    html_text = f"""<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>JU Main Campus Blueprint</title>
  <style>
    html, body {{ margin: 0; width: 100%; height: 100%; overflow: hidden; background: #0c1928; color: #f8fafc; font-family: -apple-system, sans-serif; }}
    #wrap {{ width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; cursor: grab; }}
    #wrap:active {{ cursor: grabbing; }}
    #stage {{ transform-origin: center center; transition: transform 0.04s linear; }}
    #stage svg {{ max-width: 96vw; max-height: 96vh; display: block; }}
    #tip {{ position: fixed; top: 12px; left: 12px; background: rgba(15, 23, 42, 0.92); border: 1px solid #38bdf8; border-radius: 8px; padding: 8px 12px; font-size: 13px; pointer-events: none; }}
  </style>
</head>
<body>
  <div id="tip">Scroll to zoom · Drag to pan · Hover any building to inspect OSM ID & coords</div>
  <div id="wrap"><div id="stage">{svg_text}</div></div>
  <script>
    const stage = document.getElementById('stage');
    const wrap = document.getElementById('wrap');
    const tip = document.getElementById('tip');
    let scale = 1, tx = 0, ty = 0, down = false, lx = 0, ly = 0;
    const upd = () => stage.style.transform = `translate(${{tx}}px, ${{ty}}px) scale(${{scale}})`;
    wrap.addEventListener('wheel', (e) => {{
      e.preventDefault();
      scale = Math.max(0.6, Math.min(8, scale * (e.deltaY < 0 ? 1.15 : 0.87)));
      upd();
    }}, {{ passive: false }});
    wrap.addEventListener('pointerdown', (e) => {{ down = true; lx = e.clientX; ly = e.clientY; }});
    window.addEventListener('pointerup', () => {{ down = false; }});
    window.addEventListener('pointermove', (e) => {{
      if (down) {{ tx += e.clientX - lx; ty += e.clientY - ly; lx = e.clientX; ly = e.clientY; upd(); }}
    }});
    document.querySelectorAll('.bldg').forEach((el) => {{
      el.addEventListener('mouseenter', () => {{ tip.textContent = el.getAttribute('data-info'); }});
    }});
  </script>
</body>
</html>"""
    HTML_OUT.write_text(html_text, encoding="utf-8")
    print(f"Wrote {SVG_OUT} and {HTML_OUT}")


if __name__ == "__main__":
    main()
