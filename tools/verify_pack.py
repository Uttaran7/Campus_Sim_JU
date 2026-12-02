#!/usr/bin/env python3
"""
Verifies compressed pack integrity against raw world.json & height.bin,
checks all 10 landmarks, checks spawn clearance, and enforces wire budget.
"""
import gzip
import json
import pathlib
import struct

from config import LANDMARK_DEFS

ROOT = pathlib.Path(__file__).resolve().parent.parent
WORLD_PATH = ROOT / "data" / "world.json"
HEIGHT_PATH = ROOT / "data" / "height.bin"
PACK_DIR = ROOT / "data" / "pack" / "main"


def point_in_ring(x: float, z: float, ring: list[list[float]]) -> bool:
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


def main():
    raw_world = json.loads(WORLD_PATH.read_text(encoding="utf-8"))
    raw_height = HEIGHT_PATH.read_bytes()
    manifest = json.loads((PACK_DIR / "manifest.json").read_text(encoding="utf-8"))

    world_gz = (PACK_DIR / manifest["files"]["world"]["file"]).read_bytes()
    height_gz = (PACK_DIR / manifest["files"]["height"]["file"]).read_bytes()

    unpacked_world = json.loads(gzip.decompress(world_gz).decode("utf-8"))
    unpacked_height = gzip.decompress(height_gz)

    assert unpacked_height == raw_height, "height.bin round-trip mismatch!"
    assert unpacked_height[:4] == b"JUHT", "Missing JUHT magic header!"
    hlen = struct.unpack("<I", unpacked_height[4:8])[0]
    hmeta = json.loads(unpacked_height[8 : 8 + hlen].decode("utf-8"))
    assert len(hmeta["grids"]) == 2, "Expected core + outer grids"

    assert len(unpacked_world["b"]) == len(raw_world["buildings"]), "Building count mismatch"
    assert len(unpacked_world["r"]) == len(raw_world["roads"]), "Road count mismatch"
    assert len(unpacked_world["a"]) == len(raw_world["areas"]), "Area count mismatch"

    # Verify decimetre quantization error is <= 0.1m
    max_err = 0.0
    for rb, ub in zip(raw_world["buildings"], unpacked_world["b"]):
        for (rx, rz), (ux, uz) in zip(rb["outer"], ub["o"]):
            max_err = max(max_err, abs(rx - ux * 0.1), abs(rz - uz * 0.1))
    assert max_err <= 0.06, f"Quantization error too high: {max_err}"

    # Verify strictly JU campus scope, all 10 landmarks, trees, and spawn clearance
    assert 60 <= len(raw_world["buildings"]) <= 120, f"Expected strictly JU buildings, got {len(raw_world['buildings'])}"
    assert len(unpacked_world.get("t", [])) >= 250, f"Expected lush campus trees, got {len(unpacked_world.get('t', []))}"
    expected_ids = {lm["id"] for lm in LANDMARK_DEFS}
    got_ids = {lm["id"] for lm in unpacked_world["lm"]}
    assert expected_ids == got_ids, f"Missing landmarks: {expected_ids - got_ids}"

    # Verify spawn point is clear of all buildings
    sx = unpacked_world["sp"]["x"] * 0.1
    sz = unpacked_world["sp"]["z"] * 0.1
    for b in raw_world["buildings"]:
        assert not point_in_ring(sx, sz, b["outer"]), f"Spawn ({sx}, {sz}) inside building {b['id']}!"

    # Verify wire size under 5 MB
    total_mb = manifest["totalCompressedBytes"] / (1024 * 1024)
    assert total_mb <= 5.0, f"Pack too big: {total_mb:.2f} MB"

    print(
        f"PASS verify_pack.py: {len(raw_world['buildings'])} JU buildings, "
        f"{len(raw_world['roads'])} roads, {len(raw_world['areas'])} areas, "
        f"{len(unpacked_world.get('t', []))} trees, 10/10 landmarks, "
        f"max quant err={max_err:.3f}m, pack={total_mb:.2f} MB"
    )


if __name__ == "__main__":
    main()
