"""Read bounded Nsight Systems CUDA statistics CSV exports."""
from __future__ import annotations

import csv
import io
import re
from pathlib import Path
from typing import Callable

REPORTS = ("cuda_gpu_kern_sum", "cuda_gpu_mem_time_sum", "cuda_api_sum")
MAX_CSV_BYTES = 2 * 1024 * 1024
MAX_ROWS = 10_000
TOP_ROWS = 10


def _integer(value: str) -> int:
    value = value.strip()
    if not re.fullmatch(r"(?:\d+|\d{1,3}(?:,\d{3})+)", value):
        raise ValueError("invalid_integer")
    result = int(value.replace(",", ""))
    if result > 2**63 - 1:
        raise ValueError("integer_out_of_range")
    return result


def _memory_direction(name: str) -> str:
    normalized = re.sub(r"[^a-z]", "", name.lower())
    for token, direction in (("hosttodevice", "host_to_device"),
                             ("devicetohost", "device_to_host"),
                             ("devicetodevice", "device_to_device"),
                             ("peertopeer", "peer_to_peer")):
        if token in normalized:
            return direction
    return "other"


def read_cuda_summary(path: Path, report: str, redact: Callable[[str], str]) -> dict:
    """Parse only recognized nanosecond columns; incomplete input stays unavailable."""
    unavailable = {"status": "unavailable", "report": report, "reason": "invalid_or_missing_csv"}
    if report not in REPORTS:
        return unavailable
    try:
        if path.is_symlink() or not path.is_file():
            return unavailable
        with path.open("rb") as stream:
            raw = stream.read(MAX_CSV_BYTES + 1)
        if len(raw) > MAX_CSV_BYTES:
            return {**unavailable, "reason": "csv_size_limit"}
        reader = csv.reader(io.StringIO(raw.decode("utf-8-sig"), newline=""))
        name_column = "operation" if report == "cuda_gpu_mem_time_sum" else "name"
        header = None
        for index, row in enumerate(reader):
            columns = [cell.strip().lower() for cell in row]
            count_column = next((key for key in ("instances", "num calls", "count") if key in columns), None)
            if "total time (ns)" in columns and name_column in columns and count_column:
                header = (columns.index("total time (ns)"), columns.index(count_column), columns.index(name_column))
                break
            if index >= 15:
                break
        if header is None:
            return unavailable
        time_idx, count_idx, name_idx = header
        entries = []
        total = 0
        groups: dict[str, int] = {}
        for row in reader:
            if not any(cell.strip() for cell in row):
                continue
            if len(entries) >= MAX_ROWS or len(row) <= max(header):
                return unavailable
            duration, count = _integer(row[time_idx]), _integer(row[count_idx])
            name = row[name_idx].strip()
            if not name or count < 1:
                return unavailable
            safe_name = " ".join(redact(name).split())[:160]
            entries.append({"name": safe_name, "total_ns": duration, "count": count})
            total += duration
            if report == "cuda_gpu_mem_time_sum":
                group = _memory_direction(name)
                groups[group] = groups.get(group, 0) + duration
            elif report == "cuda_api_sum" and re.match(
                    r"^(?:cuda|cu)(?:Device|Stream|Event|Ctx)Synchronize(?:_v\d+)?$", name, re.I):
                groups["synchronization_api"] = groups.get("synchronization_api", 0) + duration
        if not entries:
            return {**unavailable, "reason": "no_rows"}
        return {"status": "measured", "report": report, "total_ns": total, "row_count": len(entries),
                "groups_ns": groups, "top": sorted(entries, key=lambda item: item["total_ns"], reverse=True)[:TOP_ROWS]}
    except (OSError, UnicodeError, csv.Error, ValueError):
        return unavailable
