#!/usr/bin/env python3
"""
Transforms cached raw Overpass OSM JSON into strictly campus-only local-metre world.json
for Jadavpur University (Main Campus), including baked avenue/grove/perimeter trees.
"""
import json
import math
import pathlib
import random
import re

from config import (
    CAMPUS_ID,
    CAMPUS_WAY_ID,
    CORE_BBOX,
    LANDMARK_DEFS,
    LAT0,
    LON0,
    WAY_NAME_OVERRIDES,
    proj,
)

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"
OUT_PATH = ROOT / "data" / "world.json"


def signed_area(ring: list[tuple[float, float]]) -> float:
    a = 0.0
    n = len(ring)
    for i in range(n):
        x1, z1 = ring[i]
        x2, z2 = ring[(i + 1) % n]
        a += x1 * z2 - x2 * z1
    return 0.5 * a


def ensure_ccw(ring: list[tuple[float, float]]) -> list[tuple[float, float]]:
    return ring if signed_area(ring) > 0 else list(reversed(ring))


def point_in_ring(x: float, z: float, ring: list[tuple[float, float]]) -> bool:
    inside = False
    n = len(ring)
    j = n - 1
    for i in range(n):
        xi, zi = ring[i]
        xj, zj = ring[j]
        if ((zi > z) != (zj > z)) and (x < (xj - xi) * (z - zi) / ((zj - zi) or 1e-12) + xi):
            inside = not inside
        j = i
    return inside


def _perp_dist(pt, a, b) -> float:
    dx = b[0] - a[0]
    dz = b[1] - a[1]
    len2 = dx * dx + dz * dz
    if len2 < 1e-12:
        return math.hypot(pt[0] - a[0], pt[1] - a[1])
    t = max(0.0, min(1.0, ((pt[0] - a[0]) * dx + (pt[1] - a[1]) * dz) / len2))
    return math.hypot(pt[0] - (a[0] + t * dx), pt[1] - (a[1] + t * dz))


def dist_to_ring(x: float, z: float, ring: list[tuple[float, float]]) -> float:
    best = 1e9
    n = len(ring)
    for i in range(n):
        d = _perp_dist((x, z), ring[i], ring[(i + 1) % n])
        if d < best:
            best = d
    return best


def dist_to_polyline(x: float, z: float, pts: list[tuple[float, float]]) -> float:
    best = 1e9
    for i in range(len(pts) - 1):
        d = _perp_dist((x, z), pts[i], pts[i + 1])
        if d < best:
            best = d
    return best


def simplify_line(pts: list[tuple[float, float]], tol: float) -> list[tuple[float, float]]:
    if len(pts) <= 2:
        return pts
    max_d = -1.0
    idx = 0
    for i in range(1, len(pts) - 1):
        d = _perp_dist(pts[i], pts[0], pts[-1])
        if d > max_d:
            max_d = d
            idx = i
    if max_d > tol:
        left = simplify_line(pts[: idx + 1], tol)
        right = simplify_line(pts[idx:], tol)
        return left[:-1] + right
    return [pts[0], pts[-1]]


def simplify_ring(ring: list[tuple[float, float]], tol: float) -> list[tuple[float, float]]:
    pts = list(ring)
    if len(pts) > 1 and pts[0] == pts[-1]:
        pts = pts[:-1]
    if len(pts) <= 3:
        return pts
    cx = sum(p[0] for p in pts) / len(pts)
    cz = sum(p[1] for p in pts) / len(pts)
    start = max(range(len(pts)), key=lambda i: (pts[i][0] - cx) ** 2 + (pts[i][1] - cz) ** 2)
    ordered = pts[start:] + pts[:start] + [pts[start]]
    simp = simplify_line(ordered, tol)
    if len(simp) > 1 and simp[0] == simp[-1]:
        simp = simp[:-1]
    return simp if len(simp) >= 3 else pts


def stitch_ways(way_ids: list[int], ways: dict, nodes: dict) -> list[list[tuple[float, float]]]:
    segments = []
    for wid in way_ids:
        w = ways.get(wid)
        if not w:
            continue
        nids = w.get("nodes", [])
        if len(nids) >= 2 and all(n in nodes for n in nids):
            segments.append(list(nids))

    rings = []
    while segments:
        cur = segments.pop(0)
        changed = True
        while cur[0] != cur[-1] and changed:
            changed = False
            for i, seg in enumerate(segments):
                if seg[0] == cur[-1]:
                    cur.extend(seg[1:])
                    segments.pop(i)
                    changed = True
                    break
                if seg[-1] == cur[-1]:
                    cur.extend(reversed(seg[:-1]))
                    segments.pop(i)
                    changed = True
                    break
                if seg[-1] == cur[0]:
                    cur = seg[:-1] + cur
                    segments.pop(i)
                    changed = True
                    break
                if seg[0] == cur[0]:
                    cur = list(reversed(seg[1:])) + cur
                    segments.pop(i)
                    changed = True
                    break
        if len(cur) >= 3:
            rings.append([nodes[nid] for nid in cur])
    return rings


def centroid_of(ring: list[tuple[float, float]]) -> tuple[float, float]:
    sx = sum(p[0] for p in ring)
    sz = sum(p[1] for p in ring)
    n = max(1, len(ring))
    return (sx / n, sz / n)


def parse_height(tags: dict, area: float, lm_override: dict | None) -> float:
    if lm_override and "height" in lm_override:
        return float(lm_override["height"])
    h_raw = tags.get("height")
    if h_raw:
        m = re.search(r"([0-9]+(?:\.[0-9]+)?)", str(h_raw))
        if m:
            return max(3.2, min(48.0, float(m.group(1))))
    lvl_raw = tags.get("building:levels")
    if lvl_raw:
        m = re.search(r"([0-9]+(?:\.[0-9]+)?)", str(lvl_raw))
        if m:
            lvl = float(m.group(1))
            return max(3.6, lvl * 3.65 + 1.4)

    btype = tags.get("building", "yes")
    if btype in ("shed", "kiosk", "carport", "hut"):
        return 3.5
    if btype in ("house", "detached", "residential"):
        return 8.0
    if btype in ("garage", "warehouse", "industrial"):
        return 9.0
    return min(9.2 + math.sqrt(max(area, 16.0)) / 6.0, 18.5)


def pick_archetype(wid: int, name: str, tags: dict, lm_override: dict | None) -> str:
    if wid == 119068222 or "canteen" in name.lower():
        return "ju_canteen_brick"
    if lm_override and "archetype" in lm_override:
        return lm_override["archetype"]
    low = (name + " " + tags.get("building", "")).lower()
    if any(k in low for k in ("triguna", "alumni", "history", "english", "arts", "hostel")):
        return "ju_brick"
    if any(k in low for k in ("workshop", "tension", "mechanical", "blue earth")):
        return "ju_workshop"
    if any(k in low for k in ("aurobindo", "gandhi", "vidyapith", "administrative")):
        return "ju_heritage"
    if any(k in low for k in ("computer", "electrical", "chemical", "civil", "production", "pharmaceutical", "geological", "cognitive", "nano", "doeacc")):
        return "ju_blue_academic" if wid % 2 == 0 else "ju_academic"
    if name:
        return "ju_academic"
    return "ju_heritage" if wid % 3 == 0 else "ju_campus_other"


def classify_road(tags: dict, in_campus: bool) -> tuple[str, float] | None:
    hw = tags.get("highway")
    if not hw or hw in ("bus_stop", "crossing", "street_lamp", "traffic_signals", "turning_circle"):
        return None
    if hw in ("primary", "trunk"):
        return "asphalt", 11.0
    if hw == "secondary":
        return "asphalt", 9.0
    if hw == "tertiary":
        return "asphalt", 7.2
    if hw in ("residential", "unclassified"):
        return ("campus_road" if in_campus else "asphalt"), 5.5
    if hw == "service":
        return ("campus_road" if in_campus else "asphalt"), 4.4
    if hw in ("footway", "path", "pedestrian", "cycleway", "steps"):
        return "walk", (2.6 if hw != "steps" else 3.0)
    if hw == "track":
        return "gravel", 3.2
    return None


def classify_area(tags: dict) -> str | None:
    if tags.get("natural") == "water" or tags.get("water"):
        return "water"
    if tags.get("leisure") in ("pitch", "track", "stadium"):
        return "pitch"
    if tags.get("natural") in ("wood", "scrub") or tags.get("landuse") == "forest":
        return "wood"
    if tags.get("landuse") in ("grass", "meadow", "recreation_ground", "village_green") or tags.get("leisure") in ("park", "garden", "playground"):
        return "grass"
    if tags.get("amenity") == "parking":
        return "parking"
    return None


def is_ring_in_campus(ring: list[tuple[float, float]], campus_ring: list[tuple[float, float]]) -> bool:
    cx, cz = centroid_of(ring)
    if point_in_ring(cx, cz, campus_ring):
        return True
    inside_cnt = sum(1 for p in ring if point_in_ring(p[0], p[1], campus_ring))
    return inside_cnt >= max(1, len(ring) * 0.35)


def generate_campus_trees(campus_ring, buildings, roads, areas, landmarks):
    rng = random.Random(4207)
    trees = []  # [x, z, species (0=banyan,1=neem,2=krishnachura,3=palm), scale, planter (0/1), seed]

    b_aabbs = []
    for b in buildings:
        xs = [p[0] for p in b["outer"]]
        zs = [p[1] for p in b["outer"]]
        b_aabbs.append((min(xs) - 3.5, max(xs) + 3.5, min(zs) - 3.5, max(zs) + 3.5, b["outer"]))

    water_aabbs = []
    pitch_aabbs = []
    for a in areas:
        xs = [p[0] for p in a["outer"]]
        zs = [p[1] for p in a["outer"]]
        tup = (min(xs) - 2.0, max(xs) + 2.0, min(zs) - 2.0, max(zs) + 2.0, a["outer"])
        if a["kind"] == "water":
            water_aabbs.append(tup)
        elif a["kind"] == "pitch":
            pitch_aabbs.append(tup)

    road_aabbs = []
    for r in roads:
        xs = [p[0] for p in r["pts"]]
        zs = [p[1] for p in r["pts"]]
        pad = r["width"] * 0.5 + 2.2
        road_aabbs.append((min(xs) - pad, max(xs) + pad, min(zs) - pad, max(zs) + pad, r["pts"], pad))

    def spot_clear(x: float, z: float, min_tree_dist: float, allow_outside_campus: bool = False) -> bool:
        if not allow_outside_campus and not point_in_ring(x, z, campus_ring):
            return False
        for xmin, xmax, zmin, zmax, ring in b_aabbs:
            if xmin <= x <= xmax and zmin <= z <= zmax:
                if point_in_ring(x, z, ring) or dist_to_ring(x, z, ring) < 3.0:
                    return False
        for xmin, xmax, zmin, zmax, ring in water_aabbs:
            if xmin <= x <= xmax and zmin <= z <= zmax:
                if point_in_ring(x, z, ring) or dist_to_ring(x, z, ring) < 1.8:
                    return False
        for xmin, xmax, zmin, zmax, ring in pitch_aabbs:
            if xmin <= x <= xmax and zmin <= z <= zmax:
                if point_in_ring(x, z, ring):
                    return False
        for xmin, xmax, zmin, zmax, pts, pad in road_aabbs:
            if xmin <= x <= xmax and zmin <= z <= zmax:
                if dist_to_polyline(x, z, pts) < pad:
                    return False
        # Avoid blocking direct spawn view cone in front of Aurobindo Bhavan portico
        if -22.0 <= x <= 14.0 and 58.0 <= z <= 88.0:
            return False
        for tx, tz, *_ in trees:
            if (x - tx) ** 2 + (z - tz) ** 2 < min_tree_dist ** 2:
                return False
        return True

    def add_tree(x, z, species, scale, planter=0):
        trees.append([round(x, 2), round(z, 2), int(species), round(scale, 2), int(planter), rng.randint(0, 999)])

    # 1. Iconic Royal Palms flanking Aurobindo Bhavan (from real photos auro_1 & auro_3)
    palm_spots = [
        (-28.0, 90.0, 1.15),
        (-21.5, 92.5, 1.05),
        (19.5, 83.0, 1.18),
        (26.5, 81.5, 1.08),
        (-36.5, 91.5, 1.02),
    ]
    for px, pz, sc in palm_spots:
        if spot_clear(px, pz, 4.0):
            add_tree(px, pz, 3, sc, planter=1)

    # 2. Avenue trees with oxblood-red planters along campus roads
    for r in roads:
        if not r["inCampus"] or r["surface"] not in ("campus_road", "asphalt"):
            continue
        pts = r["pts"]
        acc = 0.0
        step_dist = 15.0
        for i in range(len(pts) - 1):
            ax, az = pts[i]
            bx, bz = pts[i + 1]
            seg_len = math.hypot(bx - ax, bz - az)
            if seg_len < 1.0:
                continue
            dx, dz = (bx - ax) / seg_len, (bz - az) / seg_len
            nx, nz = -dz, dx
            t = 0.0
            while t < seg_len:
                if acc >= step_dist:
                    acc = 0.0
                    px = ax + dx * t
                    pz = az + dz * t
                    offset = r["width"] * 0.5 + 2.8
                    for side in (-1.0, 1.0):
                        tx = px + nx * offset * side + rng.uniform(-0.6, 0.6)
                        tz = pz + nz * offset * side + rng.uniform(-0.6, 0.6)
                        if spot_clear(tx, tz, 7.5):
                            sp = rng.choices([1, 0, 2, 3], weights=[45, 30, 18, 7])[0]
                            sc = rng.uniform(0.88, 1.22)
                            add_tree(tx, tz, sp, sc, planter=1)
                step_inc = min(3.0, seg_len - t)
                t += step_inc
                acc += step_inc

    # 3. Green Zone dense shade grove
    gz_lm = next(l for l in landmarks if l["id"] == "green_zone")
    for _ in range(180):
        ang = rng.uniform(0, math.tau)
        rad = math.sqrt(rng.uniform(0, 1)) * 38.0
        tx = gz_lm["x"] + math.cos(ang) * rad
        tz = gz_lm["z"] + math.sin(ang) * rad
        if spot_clear(tx, tz, 6.0):
            sp = rng.choices([0, 1, 2], weights=[45, 35, 20])[0]
            add_tree(tx, tz, sp, rng.uniform(0.95, 1.32), planter=0)

    # 4. Jheel Par lakeside shade & Krishnachura trees
    jp_lm = next(l for l in landmarks if l["id"] == "jheel_par")
    for _ in range(140):
        ang = rng.uniform(0, math.tau)
        rad = rng.uniform(8.0, 42.0)
        tx = jp_lm["x"] + math.cos(ang) * rad
        tz = jp_lm["z"] + math.sin(ang) * rad
        if spot_clear(tx, tz, 6.2):
            sp = rng.choices([2, 0, 1, 3], weights=[35, 30, 25, 10])[0]
            add_tree(tx, tz, sp, rng.uniform(0.92, 1.28), planter=0)

    # 5. Campus-wide scattered shade trees across open lawns
    xs_c = [p[0] for p in campus_ring]
    zs_c = [p[1] for p in campus_ring]
    min_cx, max_cx = min(xs_c), max(xs_c)
    min_cz, max_cz = min(zs_c), max(zs_c)
    for _ in range(700):
        tx = rng.uniform(min_cx + 4, max_cx - 4)
        tz = rng.uniform(min_cz + 4, max_cz - 4)
        if spot_clear(tx, tz, 11.5):
            sp = rng.choices([1, 0, 2, 3], weights=[45, 30, 15, 10])[0]
            add_tree(tx, tz, sp, rng.uniform(0.85, 1.25), planter=0)

    # 6. Lush perimeter tree belt lining just inside & outside the boundary wall (screens off outside void)
    for _ in range(1600):
        tx = rng.uniform(min_cx - 95, max_cx + 95)
        tz = rng.uniform(min_cz - 95, max_cz + 95)
        inside = point_in_ring(tx, tz, campus_ring)
        d_edge = dist_to_ring(tx, tz, campus_ring)
        if (not inside and 4.0 <= d_edge <= 92.0) or (inside and 2.5 <= d_edge <= 9.0):
            if spot_clear(tx, tz, 9.2, allow_outside_campus=not inside):
                sp = rng.choices([1, 0, 2, 3], weights=[48, 32, 14, 6])[0]
                add_tree(tx, tz, sp, rng.uniform(0.95, 1.45), planter=0)

    return trees


def main():
    core = json.loads((RAW_DIR / "osm_core.json").read_text(encoding="utf-8"))
    outer_path = RAW_DIR / "osm_outer.json"
    outer = json.loads(outer_path.read_text(encoding="utf-8")) if outer_path.exists() else {"elements": []}

    nodes = {}
    ways = {}
    rels = {}
    gate_nodes = []

    for src in (outer, core):
        for el in src.get("elements", []):
            et = el["type"]
            eid = el["id"]
            if et == "node":
                nodes[eid] = proj(el["lat"], el["lon"])
                tags = el.get("tags", {})
                if tags.get("barrier") == "gate":
                    gate_nodes.append((eid, el["lat"], el["lon"], tags))
            elif et == "way":
                ways[eid] = el
            elif et == "relation":
                rels[eid] = el

    campus_way = ways[CAMPUS_WAY_ID]
    campus_pts = [nodes[nid] for nid in campus_way.get("nodes", []) if nid in nodes]
    campus_ring = ensure_ccw(simplify_ring(campus_pts, 0.7))

    lm_by_way = {lm["way_id"]: lm for lm in LANDMARK_DEFS if "way_id" in lm}

    buildings = []
    areas = []
    roads = []
    seen_b_keys = set()
    rel_member_ways = set()

    # Multipolygon relations (only inside campus)
    for rid, rel in rels.items():
        tags = rel.get("tags", {})
        if tags.get("type") not in ("multipolygon", None):
            continue
        is_b = "building" in tags
        area_kind = None if is_b else classify_area(tags)
        if not is_b and not area_kind:
            continue

        outer_ids = [m["ref"] for m in rel.get("members", []) if m["type"] == "way" and m.get("role") in ("outer", "")]
        inner_ids = [m["ref"] for m in rel.get("members", []) if m["type"] == "way" and m.get("role") == "inner"]
        rel_member_ways.update(outer_ids)
        rel_member_ways.update(inner_ids)

        tol = 0.45 if is_b else 1.0
        outer_rings = [ensure_ccw(simplify_ring(r, tol)) for r in stitch_ways(outer_ids, ways, nodes)]
        inner_rings = [ensure_ccw(simplify_ring(r, tol)) for r in stitch_ways(inner_ids, ways, nodes)]
        inner_rings = [h for h in inner_rings if abs(signed_area(h)) >= 20.0]

        for idx_r, out_r in enumerate(outer_rings):
            area = abs(signed_area(out_r))
            if area < (12.0 if is_b else 18.0):
                continue
            if not is_ring_in_campus(out_r, campus_ring):
                continue
            cx, cz = centroid_of(out_r)
            if is_b:
                if tags.get("building") in ("construction", "roof"):
                    continue
                name = tags.get("name", "")
                arch = pick_archetype(rid, name, tags, None)
                h = parse_height(tags, area, None)
                buildings.append({
                    "id": f"r{rid}_{idx_r}",
                    "name": name,
                    "landmarkId": None,
                    "archetype": arch,
                    "inCampus": True,
                    "cx": round(cx, 2),
                    "cz": round(cz, 2),
                    "padY": 0.0,
                    "height": round(h, 2),
                    "minY": 0.0,
                    "roofShape": tags.get("roof:shape", "flat"),
                    "outer": [[round(p[0], 2), round(p[1], 2)] for p in out_r],
                    "holes": [[[round(p[0], 2), round(p[1], 2)] for p in hring] for hring in inner_rings if point_in_ring(hring[0][0], hring[0][1], out_r)],
                })
            else:
                areas.append({
                    "id": f"ra{rid}_{idx_r}",
                    "name": tags.get("name", ""),
                    "kind": area_kind,
                    "inCampus": True,
                    "outer": [[round(p[0], 2), round(p[1], 2)] for p in out_r],
                    "holes": [[[round(p[0], 2), round(p[1], 2)] for p in hring] for hring in inner_rings if point_in_ring(hring[0][0], hring[0][1], out_r)],
                })

    # Ways (strictly inside campus / gate frontage)
    for wid, w in ways.items():
        if wid in rel_member_ways or wid == CAMPUS_WAY_ID:
            continue
        tags = w.get("tags", {})
        nids = w.get("nodes", [])
        if len(nids) < 2 or not all(n in nodes for n in nids):
            continue
        pts = [nodes[nid] for nid in nids]
        lm_override = lm_by_way.get(wid)

        if "building" in tags or "building:part" in tags:
            btag = tags.get("building") or tags.get("building:part")
            if btag in ("construction", "roof") and not lm_override:
                continue
            key = ("w", wid)
            if key in seen_b_keys:
                continue
            seen_b_keys.add(key)

            ring = ensure_ccw(simplify_ring(pts, 0.45))
            area = abs(signed_area(ring))
            if area < 12.0 or len(ring) < 3:
                continue
            if not lm_override and not is_ring_in_campus(ring, campus_ring):
                continue

            cx, cz = centroid_of(ring)
            name = WAY_NAME_OVERRIDES.get(wid, tags.get("name", ""))
            if lm_override:
                name = lm_override["name"]
            arch = pick_archetype(wid, name, tags, lm_override)
            h = parse_height(tags, area, lm_override)

            buildings.append({
                "id": f"w{wid}",
                "name": name,
                "landmarkId": lm_override["id"] if lm_override else None,
                "archetype": arch,
                "inCampus": True,
                "cx": round(cx, 2),
                "cz": round(cz, 2),
                "padY": 0.0,
                "height": round(h, 2),
                "minY": 0.0,
                "roofShape": "hipped" if wid == 119068222 else tags.get("roof:shape", "flat"),
                "outer": [[round(p[0], 2), round(p[1], 2)] for p in ring],
                "holes": [],
            })
            continue

        area_kind = classify_area(tags)
        if area_kind and len(nids) >= 3:
            ring = ensure_ccw(simplify_ring(pts, 1.0))
            if abs(signed_area(ring)) >= 18.0 and len(ring) >= 3:
                cx, cz = centroid_of(ring)
                if lm_override or is_ring_in_campus(ring, campus_ring) or dist_to_ring(cx, cz, campus_ring) < 18.0:
                    areas.append({
                        "id": f"w{wid}",
                        "name": lm_override["name"] if lm_override else tags.get("name", ""),
                        "kind": area_kind,
                        "inCampus": point_in_ring(cx, cz, campus_ring),
                        "landmarkId": lm_override["id"] if lm_override else None,
                        "outer": [[round(p[0], 2), round(p[1], 2)] for p in ring],
                        "holes": [],
                    })
            continue

        if "highway" in tags:
            # Keep road segments inside campus or hugging the outer Raja S.C. Mullick Rd boundary (< 26m)
            in_pts = [p for p in pts if point_in_ring(p[0], p[1], campus_ring) or dist_to_ring(p[0], p[1], campus_ring) < 26.0]
            if len(in_pts) < 2:
                continue
            cx, cz = centroid_of(pts)
            in_camp = point_in_ring(cx, cz, campus_ring)
            cls = classify_road(tags, in_camp)
            if cls:
                surf, width = cls
                simp = simplify_line(pts, 0.6)
                if len(simp) >= 2:
                    roads.append({
                        "id": f"w{wid}",
                        "name": tags.get("name", ""),
                        "surface": surf,
                        "width": round(width, 2),
                        "inCampus": in_camp,
                        "pts": [[round(p[0], 2), round(p[1], 2)] for p in simp],
                    })

    # Tag Jheel pond (way 119068218 nearest Jheel Par)
    jheel_def = next(lm for lm in LANDMARK_DEFS if lm["id"] == "jheel_par")
    jx, jz = proj(jheel_def["lat"], jheel_def["lon"])
    water_areas = [a for a in areas if a["kind"] == "water"]
    if water_areas:
        nearest_water = min(
            water_areas,
            key=lambda a: (centroid_of(a["outer"])[0] - jx) ** 2 + (centroid_of(a["outer"])[1] - jz) ** 2,
        )
        if not nearest_water["name"]:
            nearest_water["name"] = "Jheel"
        nearest_water["landmarkId"] = "jheel_par"

    landmarks = []
    for lm in LANDMARK_DEFS:
        lx, lz = proj(lm["lat"], lm["lon"])
        matched_b = next((b for b in buildings if b.get("landmarkId") == lm["id"]), None)
        if matched_b:
            lx, lz = matched_b["cx"], matched_b["cz"]
        landmarks.append({
            "id": lm["id"],
            "name": lm["name"],
            "kind": lm["kind"],
            "x": round(lx, 2),
            "z": round(lz, 2),
            "radius": lm.get("radius", 32.0),
            "wayId": lm.get("way_id"),
        })

    # Heroic 3/4 view showing Aurobindo Bhavan's central portico, west tower, colonnade & Royal Palms
    candidates = [
        (-25.0, 62.5),
        (-21.0, 65.0),
        (-13.5, 67.5),
    ]
    spawn_x, spawn_z = candidates[0]
    for cx_cand, cz_cand in candidates:
        clear = True
        for b in buildings:
            pts_check = [(cx_cand, cz_cand), (cx_cand + 2.4, cz_cand), (cx_cand - 2.4, cz_cand), (cx_cand, cz_cand + 2.4), (cx_cand, cz_cand - 2.4)]
            if any(point_in_ring(px, pz, b["outer"]) for px, pz in pts_check):
                clear = False
                break
        if clear:
            spawn_x, spawn_z = cx_cand, cz_cand
            break

    # Aim toward center of north facade (-3.5, 102.0)
    dx = -3.5 - spawn_x
    dz = 102.0 - spawn_z
    spawn_yaw = math.atan2(-dx, -dz)

    gates = []
    for eid, glat, glon, tags in gate_nodes:
        gx, gz = proj(glat, glon)
        if point_in_ring(gx, gz, campus_ring) or dist_to_ring(gx, gz, campus_ring) < 20.0:
            gates.append({
                "name": tags.get("name", "Campus Gate"),
                "x": round(gx, 2),
                "z": round(gz, 2),
            })

    trees = generate_campus_trees(campus_ring, buildings, roads, areas, landmarks)

    world = {
        "campusId": CAMPUS_ID,
        "origin": {"lat": LAT0, "lon": LON0},
        "bounds": {"core": CORE_BBOX, "outer": CORE_BBOX},
        "spawn": {"x": round(spawn_x, 2), "z": round(spawn_z, 2), "yaw": round(spawn_yaw, 4)},
        "campusBoundary": [[round(p[0], 2), round(p[1], 2)] for p in campus_ring],
        "landmarks": landmarks,
        "buildings": buildings,
        "roads": roads,
        "areas": areas,
        "gates": gates,
        "trees": trees,
    }

    OUT_PATH.write_text(json.dumps(world, separators=(",", ":")), encoding="utf-8")
    print(
        f"Built campus-only world.json: {len(buildings)} JU buildings, "
        f"{len(roads)} roads/paths, {len(areas)} areas, {len(trees)} trees, "
        f"{len(landmarks)} landmarks, {len(gates)} gates"
    )
    print(f"Spawn at Aurobindo Bhavan front: x={spawn_x:.2f}m, z={spawn_z:.2f}m, yaw={spawn_yaw:.3f}")


if __name__ == "__main__":
    main()
