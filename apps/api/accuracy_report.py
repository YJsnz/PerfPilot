"""Validate target-reported classification accuracy and compare it to a baseline."""
from __future__ import annotations

import json
import re
import statistics
from fractions import Fraction


def parse_accuracy_report(stdout: str) -> tuple[dict | None, str]:
    lines = [line for line in stdout.splitlines() if line.startswith("PERFPILOT_ACCURACY=")]
    if not lines:
        return None, "not_seen"
    if len(lines) != 1 or len(lines[0]) > 512:
        return None, "invalid"
    try:
        payload = json.loads(lines[0].split("=", 1)[1])
    except (ValueError, TypeError):
        return None, "invalid"
    if not isinstance(payload, dict) or set(payload) != {"schema_version", "correct", "total", "dataset_sha256"}:
        return None, "invalid"
    version, correct, total, dataset = (payload[key] for key in ("schema_version", "correct", "total", "dataset_sha256"))
    if (type(version) is not int or version != 1 or type(correct) is not int or type(total) is not int
            or not 0 <= correct <= total <= 10**12 or total == 0
            or not isinstance(dataset, str) or not re.fullmatch(r"[a-fA-F0-9]{64}", dataset)):
        return None, "invalid"
    return {"status": "measured", "correct": correct, "total": total, "dataset_sha256": dataset.lower(),
            "accuracy": correct / total, "independently_verified": False}, "measured"


def summarize_accuracy(records: list[dict], expected: int) -> dict:
    unavailable = {"status": "unavailable", "source": "target_reported_classification_accuracy",
                   "independently_verified": False}
    if expected < 1 or len(records) != expected or any(item.get("status") != "measured" for item in records):
        return {**unavailable, "reason": "missing_or_invalid_samples"}
    identity = {(item["dataset_sha256"], item["total"]) for item in records}
    if len(identity) != 1:
        return {**unavailable, "reason": "dataset_or_count_changed"}
    dataset, total = next(iter(identity))
    counts = [item["correct"] for item in records]
    ratios = [Fraction(count, total) for count in counts]
    return {"status": "measured", "source": unavailable["source"], "independently_verified": False,
            "dataset_sha256": dataset, "total": total, "correct_samples": counts,
            "median": float(statistics.median(ratios)), "minimum": float(min(ratios))}


def accuracy_matches_baseline(current: dict, baseline: dict | None, is_baseline: bool) -> bool:
    if current.get("status") != "measured":
        return False
    if is_baseline:
        return True
    return bool(baseline and baseline.get("status") == "measured"
                and (current.get("dataset_sha256"), current.get("total"))
                == (baseline.get("dataset_sha256"), baseline.get("total")))


def accuracy_constraint(current: dict, baseline: dict | None, tolerance: float, is_baseline: bool) -> dict:
    result = {"limit": tolerance, "unit": "absolute_accuracy_ratio", "source": "target_reported",
              "independently_verified": False}
    if current.get("status") != "measured":
        return {**result, "status": "unavailable", "reason": "current_accuracy_unavailable"}
    if is_baseline:
        return {**result, "status": "passed", "actual_drop": 0, "reference": "baseline_self"}
    if not baseline or baseline.get("status") != "measured":
        return {**result, "status": "unavailable", "reason": "baseline_accuracy_unavailable"}
    if (current.get("dataset_sha256"), current.get("total")) != (baseline.get("dataset_sha256"), baseline.get("total")):
        return {**result, "status": "unavailable", "reason": "dataset_or_count_mismatch"}
    base = statistics.median(Fraction(count, baseline["total"]) for count in baseline["correct_samples"])
    worst = min(Fraction(count, current["total"]) for count in current["correct_samples"])
    drop = max(Fraction(0), base - worst)
    return {**result, "status": "passed" if drop <= Fraction(str(tolerance)) else "violated",
            "actual_drop": float(drop), "baseline_median": float(base), "candidate_minimum": float(worst),
            "dataset_sha256": current["dataset_sha256"], "reference": "original_baseline"}
