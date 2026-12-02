#!/usr/bin/env python3
"""
Polite offline OpenStreetMap fetcher for Jadavpur University Main Campus.
Caches raw Overpass responses to data/raw/osm_core.json and data/raw/osm_outer.json.
"""
import argparse
import json
import pathlib
import time
import urllib.parse
import urllib.request

from config import CAMPUS_WAY_ID, CORE_BBOX, OUTER_BBOX

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / "data" / "raw"

OVERPASS_ENDPOINTS = [
    "https://overpass-api.de/api/interpreter",
    "https://overpass.kumi.systems/api/interpreter",
]
USER_AGENT = "JadavpurCampusSimulator/0.1 (unofficial student 3D campus map; offline bake)"


def core_query(bbox: tuple[float, float, float, float]) -> str:
    s, w, n, e = bbox
    return f"""[out:json][timeout:180];
(
  way({CAMPUS_WAY_ID});
  way["building"]({s},{w},{n},{e});
  relation["building"]({s},{w},{n},{e});
  way["building:part"]({s},{w},{n},{e});
  way["highway"]({s},{w},{n},{e});
  way["landuse"~"grass|meadow|forest|recreation_ground|village_green"]({s},{w},{n},{e});
  way["leisure"~"park|garden|pitch|track|stadium|playground"]({s},{w},{n},{e});
  relation["leisure"~"park|garden|stadium"]({s},{w},{n},{e});
  way["natural"~"wood|scrub|water|grassland|sand"]({s},{w},{n},{e});
  relation["natural"~"wood|water"]({s},{w},{n},{e});
  way["waterway"]({s},{w},{n},{e});
  way["amenity"~"parking|university|college"]({s},{w},{n},{e});
  relation["amenity"~"university|college"]({s},{w},{n},{e});
  node["barrier"="gate"]({s},{w},{n},{e});
  node["natural"="tree"]({s},{w},{n},{e});
  way["natural"="tree_row"]({s},{w},{n},{e});
  node["amenity"~"bench|fountain|bicycle_parking|waste_basket"]({s},{w},{n},{e});
  node["highway"="street_lamp"]({s},{w},{n},{e});
);
out body;
>;
out skel qt;"""


def outer_query(bbox: tuple[float, float, float, float]) -> str:
    s, w, n, e = bbox
    # South Kolkata residential density is very high; keep outer buildings within ~1.9 km
    # and pull major roads/parks/water across the full 3.4 km horizon box.
    bs, bw, bn, be = 22.4910, 88.3630, 22.5080, 88.3800
    return f"""[out:json][timeout:120];
(
  way["building"]({bs},{bw},{bn},{be});
  way["highway"~"primary|secondary|tertiary|trunk|residential|unclassified"]({s},{w},{n},{e});
  way["natural"="water"]({s},{w},{n},{e});
  relation["natural"="water"]({s},{w},{n},{e});
  way["landuse"~"grass|park|forest|recreation_ground"]({s},{w},{n},{e});
  way["leisure"~"park|pitch|stadium"]({s},{w},{n},{e});
);
out body;
>;
out skel qt;"""


def fetch_overpass(query: str, out_path: pathlib.Path, force: bool = False) -> dict:
    if out_path.exists() and not force:
        print(f"Using cached {out_path.relative_to(ROOT)} ({out_path.stat().st_size // 1024} KB)")
        return json.loads(out_path.read_text(encoding="utf-8"))

    body = urllib.parse.urlencode({"data": query}).encode("utf-8")
    last_err = None
    for endpoint in OVERPASS_ENDPOINTS:
        try:
            print(f"Fetching {out_path.name} from {endpoint}...")
            req = urllib.request.Request(
                endpoint,
                data=body,
                headers={"User-Agent": USER_AGENT, "Content-Type": "application/x-www-form-urlencoded"},
                method="POST",
            )
            with urllib.request.urlopen(req, timeout=180) as resp:
                raw = resp.read().decode("utf-8")
            parsed = json.loads(raw)
            if "elements" not in parsed:
                raise RuntimeError(f"Unexpected Overpass payload keys: {list(parsed.keys())}")
            out_path.parent.mkdir(parents=True, exist_ok=True)
            out_path.write_text(raw, encoding="utf-8")
            print(f"Saved {out_path.relative_to(ROOT)}: {len(parsed['elements'])} elements ({len(raw) // 1024} KB)")
            return parsed
        except Exception as exc:
            last_err = exc
            print(f"Warning: {endpoint} failed ({exc}); trying fallback...")
            time.sleep(1.5)
    raise RuntimeError(f"All Overpass endpoints failed for {out_path.name}: {last_err}")


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="Re-download even if cached")
    args = parser.parse_args()

    fetch_overpass(core_query(CORE_BBOX), RAW_DIR / "osm_core.json", force=args.force)
    time.sleep(1.0)
    fetch_overpass(outer_query(OUTER_BBOX), RAW_DIR / "osm_outer.json", force=args.force)


if __name__ == "__main__":
    main()
