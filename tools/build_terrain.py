#!/usr/bin/env python3
"""
Builds core & outer elevation grids (Kolkata flat y=0 datum + subtle Jheel basin)
and writes level padY into data/world.json and binary grids into data/height.bin.
"""
import json
import math
import pathlib
import statistics
import struct

from config import CORE_BBOX, OUTER_BBOX, proj

ROOT = pathlib.Path(__file__).resolve().parent.parent
WORLD_PATH = ROOT / "data" / "world.json"
HEIGHT_PATH = ROOT / "data" / "height.bin"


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


def build_grid(bbox: tuple[float, float, float, float], step: float, water_polys: list):
    s, w, n, e = bbox
    x0, z1 = proj(s, w)
    x1, z0 = proj(n, e)
    min_x = math.floor(min(x0, x1) / step) * step
    max_x = math.ceil(max(x0, x1) / step) * step
    min_z = math.floor(min(z0, z1) / step) * step
    max_z = math.ceil(max(z0, z1) / step) * step

    nx = int(round((max_x - min_x) / step)) + 1
    nz = int(round((max_z - min_z) / step)) + 1
    data = [0.0] * (nx * nz)

    # Precompute AABBs for water ponds so basin check stays fast
    water_aabbs = []
    for ring in water_polys:
        xs = [p[0] for p in ring]
        zs = [p[1] for p in ring]
        water_aabbs.append((min(xs) - step, max(xs) + step, min(zs) - step, max(zs) + step, ring))

    for iz in range(nz):
        z = min_z + iz * step
        for ix in range(nx):
            x = min_x + ix * step
            y = 0.0
            for xmin, xmax, zmin, zmax, ring in water_aabbs:
                if xmin <= x <= xmax and zmin <= z <= zmax and point_in_ring(x, z, ring):
                    y = -1.1
                    break
            data[iz * nx + ix] = y

    return {"name": "", "minX": min_x, "minZ": min_z, "step": step, "nx": nx, "nz": nz, "data": data}


def sample_grid(g: dict, x: float, z: float) -> float:
    fx = (x - g["minX"]) / g["step"]
    fz = (z - g["minZ"]) / g["step"]
    ix = max(0, min(g["nx"] - 2, int(math.floor(fx))))
    iz = max(0, min(g["nz"] - 2, int(math.floor(fz))))
    tx = max(0.0, min(1.0, fx - ix))
    tz = max(0.0, min(1.0, fz - iz))
    d = g["data"]
    nx = g["nx"]
    h00 = d[iz * nx + ix]
    h10 = d[iz * nx + ix + 1]
    h01 = d[(iz + 1) * nx + ix]
    h11 = d[(iz + 1) * nx + ix + 1]
    return (h00 * (1 - tx) + h10 * tx) * (1 - tz) + (h01 * (1 - tx) + h11 * tx) * tz


def main():
    world = json.loads(WORLD_PATH.read_text(encoding="utf-8"))
    water_polys = [a["outer"] for a in world.get("areas", []) if a["kind"] == "water"]

    core_grid = build_grid(CORE_BBOX, 5.0, water_polys)
    core_grid["name"] = "core"
    outer_grid = build_grid(OUTER_BBOX, 25.0, water_polys)
    outer_grid["name"] = "outer"

    # Compute median level padY along each building outline
    for b in world["buildings"]:
        samples = [sample_grid(core_grid, p[0], p[1]) for p in b["outer"]]
        b["padY"] = round(statistics.median(samples) if samples else 0.0, 2)

    WORLD_PATH.write_text(json.dumps(world, separators=(",", ":")), encoding="utf-8")

    # Pack binary height grids with 8-byte alignment
    grids_meta = []
    payload_chunks = bytearray()
    header_placeholder = {"grids": []}
    for g in (core_grid, outer_grid):
        header_placeholder["grids"].append({
            "name": g["name"],
            "minX": g["minX"],
            "minZ": g["minZ"],
            "step": g["step"],
            "nx": g["nx"],
            "nz": g["nz"],
            "count": len(g["data"]),
            "offset": 0,
        })

    # Compute exact aligned offsets
    prelim_len = len(json.dumps(header_placeholder, separators=(",", ":")).encode("utf-8")) + 128
    base_offset = ((8 + prelim_len + 7) // 8) * 8

    offset = base_offset
    for g in (core_grid, outer_grid):
        grids_meta.append({
            "name": g["name"],
            "minX": g["minX"],
            "minZ": g["minZ"],
            "step": g["step"],
            "nx": g["nx"],
            "nz": g["nz"],
            "count": len(g["data"]),
            "offset": offset,
        })
        offset += len(g["data"]) * 4

    header_bytes = json.dumps({"grids": grids_meta}, separators=(",", ":")).encode("utf-8")
    pad_len = base_offset - (8 + len(header_bytes))
    assert pad_len >= 0

    out = bytearray()
    out.extend(b"JUHT")
    out.extend(struct.pack("<I", len(header_bytes)))
    out.extend(header_bytes)
    out.extend(b"\x00" * pad_len)
    for g in (core_grid, outer_grid):
        out.extend(struct.pack(f"<{len(g['data'])}f", *g["data"]))

    HEIGHT_PATH.write_bytes(bytes(out))
    print(
        f"Built height.bin ({len(out) // 1024} KB): "
        f"core {core_grid['nx']}x{core_grid['nz']} @ {core_grid['step']}m, "
        f"outer {outer_grid['nx']}x{outer_grid['nz']} @ {outer_grid['step']}m"
    )


if __name__ == "__main__":
    main()
