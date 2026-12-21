#!/usr/bin/env python3
"""Regenerate the PWA icons (pure standard library, no Pillow needed).

Usage:  python3 tools/make_icons.py
Writes: icons/icon-192.png, icons/icon-512.png, icons/apple-touch-icon.png (180x180)

The artwork is full-bleed (no transparency, no rounded corners) because iOS
rounds the corners itself, and the dumbbell sits inside the maskable safe zone.
"""
import os
import struct
import zlib

BG = (20, 17, 31)          # #14111f
HANDLE = (244, 239, 230)   # #f4efe6
INNER = (255, 107, 61)      # #ff6b3d
OUTER = (214, 242, 92)      # #d6f25c

# (x0, y0, x1, y1, corner radius, colour) in unit coordinates, drawn back to front.
SHAPES = [
    (0.30, 0.465, 0.70, 0.535, 0.03, HANDLE),
    (0.23, 0.30, 0.31, 0.70, 0.035, INNER),
    (0.69, 0.30, 0.77, 0.70, 0.035, INNER),
    (0.15, 0.385, 0.22, 0.615, 0.03, OUTER),
    (0.78, 0.385, 0.85, 0.615, 0.03, OUTER),
]


def inside_rrect(px, py, x0, y0, x1, y1, r):
    if px < x0 or px > x1 or py < y0 or py > y1:
        return False
    cx = min(max(px, x0 + r), x1 - r)
    cy = min(max(py, y0 + r), y1 - r)
    return (px - cx) ** 2 + (py - cy) ** 2 <= r * r


def render(size, ss=3):
    rows = []
    for j in range(size):
        row = bytearray([0])  # PNG filter type 0
        for i in range(size):
            acc = [0, 0, 0]
            for sj in range(ss):
                for si in range(ss):
                    px = (i + (si + 0.5) / ss) / size
                    py = (j + (sj + 0.5) / ss) / size
                    col = BG
                    for x0, y0, x1, y1, r, c in SHAPES:
                        if inside_rrect(px, py, x0, y0, x1, y1, r):
                            col = c
                    acc[0] += col[0]; acc[1] += col[1]; acc[2] += col[2]
            n = ss * ss
            row += bytes((acc[0] // n, acc[1] // n, acc[2] // n))
        rows.append(bytes(row))
    return b"".join(rows)


def png(size):
    def chunk(tag, data):
        c = struct.pack(">I", len(data)) + tag + data
        return c + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)
    ihdr = struct.pack(">IIBBBBB", size, size, 8, 2, 0, 0, 0)
    return (b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) +
            chunk(b"IDAT", zlib.compress(render(size), 9)) + chunk(b"IEND", b""))


if __name__ == "__main__":
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "icons")
    os.makedirs(out, exist_ok=True)
    for name, size in (("icon-192.png", 192), ("icon-512.png", 512), ("apple-touch-icon.png", 180)):
        with open(os.path.join(out, name), "wb") as f:
            f.write(png(size))
        print("wrote", name)
