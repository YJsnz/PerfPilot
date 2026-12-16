"""Validate target-reported CUDA event throughput without treating it as wall time."""
from __future__ import annotations

import json
import math
import re
import statistics


def parse_gpu_event_report(stdout: str) -> tuple[dict | None, str]:
    lines = [line for line in stdout.splitlines() if line.startswith("PERFPILOT_GPU_EVENTS=")]
    if not lines:
        return None, "not_seen"
    if len(lines) != 1 or len(lines[0]) > 1024:
        return None, "invalid"
    try:
        payload = json.loads(lines[0].split("=", 1)[1])
    except (ValueError, TypeError):
        return None, "invalid"
    fields = {"schema_version", "items", "elapsed_ms", "device_id", "workload_sha256", "timing_scope"}
    if not isinstance(payload, dict) or set(payload) != fields:
        return None, "invalid"
    version, items, elapsed = payload["schema_version"], payload["items"], payload["elapsed_ms"]
    device, workload = payload["device_id"], payload["workload_sha256"]
    if (type(version) is not int or version != 1 or type(items) is not int or not 0 < items <= 10**12
            or isinstance(elapsed, bool) or not isinstance(elapsed, (int, float))
            or not isinstance(device, str) or not re.fullmatch(r"[A-Za-z0-9_.:/-]{1,128}", device)
            or not isinstance(workload, str) or not re.fullmatch(r"[a-fA-F0-9]{64}", workload)
            or payload["timing_scope"] != "cuda_events_synchronized"):
        return None, "invalid"
    try:
        elapsed = float(elapsed)
        throughput = items * 1000.0 / elapsed if elapsed > 0 else 0
    except (OverflowError, ValueError):
        return None, "invalid"
    if not math.isfinite(elapsed) or not math.isfinite(throughput) or throughput <= 0:
        return None, "invalid"
    return {"status": "measured", "items": items, "elapsed_ms": elapsed, "device_id": device,
            "workload_sha256": workload.lower(), "items_per_second": throughput,
            "scope": "target_reported_cuda_events", "independently_verified": False}, "measured"


def summarize_gpu_events(records: list[dict], expected: int) -> dict:
    unavailable = {"status": "unavailable", "scope": "target_reported_cuda_events", "independently_verified": False}
    if expected < 1 or len(records) != expected or any(item.get("status") != "measured" for item in records):
        return {**unavailable, "reason": "missing_or_invalid_samples"}
    identities = {(item["device_id"], item["workload_sha256"], item["items"]) for item in records}
    if len(identities) != 1:
        return {**unavailable, "reason": "device_or_workload_changed"}
    device, workload, items = next(iter(identities))
    rates = [item["items_per_second"] for item in records]
    return {"status": "measured", "scope": unavailable["scope"], "independently_verified": False,
            "device_id": device, "workload_sha256": workload, "items": items,
            "elapsed_ms_samples": [item["elapsed_ms"] for item in records],
            "samples": rates, "median": statistics.median(rates)}


def gpu_events_match_baseline(current: dict, baseline: dict | None, is_baseline: bool) -> bool:
    if current.get("status") != "measured":
        return False
    if is_baseline:
        return True
    keys = ("device_id", "workload_sha256", "items")
    return bool(baseline and baseline.get("status") == "measured"
                and all(current.get(key) == baseline.get(key) for key in keys))
