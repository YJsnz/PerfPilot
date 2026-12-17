"""Generate the deterministic 256 × 256 binary PGM checkerboard."""
from pathlib import Path


def main() -> None:
    width = height = 256
    pixels = bytes(255 if (x // 32 + y // 32) % 2 else 0
                   for y in range(height) for x in range(width))
    target = Path(__file__).resolve().parent / "samples" / "checkerboard.pgm"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(f"P5\n{width} {height}\n255\n".encode("ascii") + pixels)


if __name__ == "__main__":
    main()
