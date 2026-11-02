import argparse
import csv
import hashlib
import json
from pathlib import Path


def summarize(input_path: Path) -> tuple[dict, str]:
    services: dict[str, dict[str, int]] = {}
    row_count = 0
    with input_path.open("r", newline="", encoding="utf-8") as handle:
        for row in csv.DictReader(handle):
            item = services.setdefault(row["service"], {"requests": 0, "errors": 0, "bytes": 0, "latency_ms": 0})
            status = int(row["status"])
            item["requests"] += 1
            item["errors"] += status >= 500
            item["bytes"] += int(row["bytes"])
            item["latency_ms"] += int(row["latency_ms"])
            row_count += 1

    summary = {"rows": row_count, "services": services}
    canonical = json.dumps(summary, sort_keys=True, separators=(",", ":")).encode()
    return summary, hashlib.sha256(canonical).hexdigest()


def main() -> None:
    parser = argparse.ArgumentParser(description="Aggregate deterministic event CSV data")
    parser.add_argument("input", type=Path)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    summary, digest = summarize(args.input)
    report = {**summary, "output_sha256": digest}
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, indent=2, sort_keys=True) + "\n", encoding="utf-8")
    print(json.dumps(report, sort_keys=True, separators=(",", ":")))


if __name__ == "__main__":
    main()
