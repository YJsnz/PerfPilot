from __future__ import annotations

import argparse
import hashlib
import json
import math
from pathlib import Path


def read_pgm(path: Path) -> tuple[int, int, list[int]]:
    """Read an 8-bit binary PGM (P5) image."""
    data = path.read_bytes()
    tokens: list[bytes] = []
    index = 0
    while len(tokens) < 4:
        while index < len(data) and data[index] in b" \t\r\n":
            index += 1
        if index < len(data) and data[index] == ord("#"):
            while index < len(data) and data[index] not in b"\r\n":
                index += 1
            continue
        start = index
        while index < len(data) and data[index] not in b" \t\r\n#":
            index += 1
        if start == index:
            raise ValueError("Malformed PGM header")
        tokens.append(data[start:index])
    if tokens[0] != b"P5":
        raise ValueError("Only binary PGM (P5) images are supported")
    width, height, max_value = map(int, tokens[1:])
    if width < 3 or height < 3 or max_value != 255:
        raise ValueError("Expected an 8-bit PGM image at least 3x3 pixels")
    # Consume the single header/raster separator (including a CRLF pair).
    # Pixel bytes may themselves be whitespace values such as 0x20.
    if index >= len(data) or data[index] not in b" \t\r\n":
        raise ValueError("Missing PGM header/raster separator")
    if data[index:index + 2] == b"\r\n":
        index += 2
    else:
        index += 1
    pixels = data[index:]
    if len(pixels) != width * height:
        raise ValueError("PGM pixel data length does not match its dimensions")
    return width, height, list(pixels)


def sobel_edges(width: int, height: int, pixels: list[int], threshold: int) -> tuple[bytes, int]:
    """Apply 3x3 Sobel gradients and emit a binary edge mask."""
    edges = bytearray(width * height)
    edge_count = 0
    for y in range(1, height - 1):
        row = y * width
        for x in range(1, width - 1):
            tl, tc, tr = pixels[row - width + x - 1:row - width + x + 2]
            ml, mr = pixels[row + x - 1], pixels[row + x + 1]
            bl, bc, br = pixels[row + width + x - 1:row + width + x + 2]
            gx = -tl + tr - 2 * ml + 2 * mr - bl + br
            gy = -tl - 2 * tc - tr + bl + 2 * bc + br
            if math.isqrt(gx * gx + gy * gy) >= threshold:
                edges[row + x] = 255
                edge_count += 1
    return bytes(edges), edge_count


def write_pgm(path: Path, width: int, height: int, pixels: bytes) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(f"P5\n{width} {height}\n255\n".encode("ascii") + pixels)


def main() -> None:
    parser = argparse.ArgumentParser(description="Sobel edge detector for 8-bit PGM images")
    parser.add_argument("image", type=Path, help="input PGM image")
    parser.add_argument("--output", type=Path, default=Path("edges.pgm"), help="output edge-mask PGM")
    parser.add_argument("--threshold", type=int, default=180, help="gradient magnitude threshold")
    args = parser.parse_args()
    if not 1 <= args.threshold <= 1442:
        parser.error("--threshold must be between 1 and 1442")
    width, height, pixels = read_pgm(args.image)
    edges, edge_count = sobel_edges(width, height, pixels, args.threshold)
    write_pgm(args.output, width, height, edges)
    print(json.dumps({
        "algorithm": "sobel-3x3",
        "width": width,
        "height": height,
        "threshold": args.threshold,
        "edge_pixels": edge_count,
        "output_sha256": hashlib.sha256(edges).hexdigest(),
    }, sort_keys=True))


if __name__ == "__main__":
    main()
