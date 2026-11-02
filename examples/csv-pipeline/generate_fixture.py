import argparse
import csv
from pathlib import Path


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate deterministic PerfPilot CSV demo data")
    parser.add_argument("--rows", type=int, default=30_000)
    parser.add_argument("--output", type=Path, default=Path("samples/events.csv"))
    args = parser.parse_args()
    if args.rows < 1:
        parser.error("--rows must be positive")

    args.output.parent.mkdir(parents=True, exist_ok=True)
    services = ("catalog", "checkout", "identity", "search", "media", "billing")
    with args.output.open("w", newline="", encoding="utf-8") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(("timestamp", "service", "latency_ms", "status", "bytes"))
        for index in range(args.rows):
            service = services[(index * 7 + index // 19) % len(services)]
            latency = 4 + (index * 37 + index // 11) % 497
            status = 500 if index % 113 == 0 else 404 if index % 47 == 0 else 200
            size = 256 + (index * 131 + index // 5) % 65_536
            writer.writerow((f"2026-01-{1 + index % 28:02d}T{index % 24:02d}:{index % 60:02d}:00Z", service, latency, status, size))
    print(f"wrote {args.rows} rows to {args.output}")


if __name__ == "__main__":
    main()
