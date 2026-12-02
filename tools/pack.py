#!/usr/bin/env python3
"""
Compresses data/world.json and data/height.bin into data/pack/main/*.gz + manifest.json.
"""
import gzip
import hashlib
import json
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
WORLD_PATH = ROOT / "data" / "world.json"
HEIGHT_PATH = ROOT / "data" / "height.bin"
PACK_DIR = ROOT / "data" / "pack" / "main"


def enc_ring(ring):
    return [[round(p[0] * 10), round(p[1] * 10)] for p in ring]


def compact_world(world: dict) -> dict:
    return {
        "cid": world["campusId"],
        "ori": world["origin"],
        "sp": {
            "x": round(world["spawn"]["x"] * 10),
            "z": round(world["spawn"]["z"] * 10),
            "y": world["spawn"]["yaw"],
        },
        "cb": enc_ring(world.get("campusBoundary", [])),
        "lm": [
            {
                "id": l["id"],
                "n": l["name"],
                "k": l["kind"],
                "x": round(l["x"] * 10),
                "z": round(l["z"] * 10),
                "r": round(l["radius"] * 10),
                **({"w": l["wayId"]} if l.get("wayId") else {}),
            }
            for l in world["landmarks"]
        ],
        "b": [
            {
                "id": b["id"],
                **({"n": b["name"]} if b["name"] else {}),
                **({"l": b["landmarkId"]} if b.get("landmarkId") else {}),
                "a": b["archetype"],
                "c": 1 if b["inCampus"] else 0,
                "cx": round(b["cx"] * 10),
                "cz": round(b["cz"] * 10),
                "p": round(b["padY"] * 10),
                "h": round(b["height"] * 10),
                **({"my": round(b["minY"] * 10)} if b.get("minY") else {}),
                **({"rs": b["roofShape"]} if b.get("roofShape", "flat") != "flat" else {}),
                "o": enc_ring(b["outer"]),
                **({"ho": [enc_ring(h) for h in b["holes"]]} if b.get("holes") else {}),
            }
            for b in world["buildings"]
        ],
        "r": [
            {
                "id": r["id"],
                **({"n": r["name"]} if r["name"] else {}),
                "s": r["surface"],
                "w": round(r["width"] * 10),
                "c": 1 if r["inCampus"] else 0,
                "p": enc_ring(r["pts"]),
            }
            for r in world["roads"]
        ],
        "a": [
            {
                "id": a["id"],
                **({"n": a["name"]} if a["name"] else {}),
                "k": a["kind"],
                "c": 1 if a["inCampus"] else 0,
                "o": enc_ring(a["outer"]),
                **({"ho": [enc_ring(h) for h in a["holes"]]} if a.get("holes") else {}),
            }
            for a in world["areas"]
        ],
        "g": [
            {"n": g["name"], "x": round(g["x"] * 10), "z": round(g["z"] * 10)}
            for g in world.get("gates", [])
        ],
        "t": [
            [round(t[0] * 10), round(t[1] * 10), t[2], round(t[3] * 100), t[4], t[5]]
            for t in world.get("trees", [])
        ],
    }


def main():
    PACK_DIR.mkdir(parents=True, exist_ok=True)
    world = json.loads(WORLD_PATH.read_text(encoding="utf-8"))
    compact = compact_world(world)
    world_raw_bytes = json.dumps(compact, separators=(",", ":")).encode("utf-8")
    world_gz_bytes = gzip.compress(world_raw_bytes, compresslevel=9, mtime=0)

    height_raw_bytes = HEIGHT_PATH.read_bytes()
    height_gz_bytes = gzip.compress(height_raw_bytes, compresslevel=9, mtime=0)

    (PACK_DIR / "world.json.gz").write_bytes(world_gz_bytes)
    (PACK_DIR / "height.bin.gz").write_bytes(height_gz_bytes)

    manifest = {
        "campusId": world["campusId"],
        "version": 1,
        "totalCompressedBytes": len(world_gz_bytes) + len(height_gz_bytes),
        "files": {
            "world": {
                "file": "world.json.gz",
                "bytes": len(world_gz_bytes),
                "rawBytes": len(world_raw_bytes),
                "sha256": hashlib.sha256(world_gz_bytes).hexdigest()[:16],
            },
            "height": {
                "file": "height.bin.gz",
                "bytes": len(height_gz_bytes),
                "rawBytes": len(height_raw_bytes),
                "sha256": hashlib.sha256(height_gz_bytes).hexdigest()[:16],
            },
        },
    }
    (PACK_DIR / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")

    total_kb = manifest["totalCompressedBytes"] / 1024.0
    print(
        f"Packed data/pack/main/: world.json.gz={len(world_gz_bytes)/1024:.1f} KB, "
        f"height.bin.gz={len(height_gz_bytes)/1024:.1f} KB, total={total_kb:.1f} KB"
    )


if __name__ == "__main__":
    main()
