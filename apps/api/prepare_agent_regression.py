"""Prepare a reviewed, minimized regression fixture from a failed Agent trace."""
from __future__ import annotations

import argparse
import hashlib
import json
import re
from pathlib import Path
from typing import Any

from evaluate_agent_trace import (
    check_case,
    redact_trace_value,
    validate_cases_payload,
    validate_trace_payload,
)

MAX_INPUT_BYTES = 8 * 1024 * 1024
LOCAL_PATH = re.compile(r"(?i)(?:[a-z]:[\\/]|\\\\[^\\\s]+\\|/(?:users|home|root)/)")


def read_object(path: Path) -> dict[str, Any]:
    if not path.is_file() or path.stat().st_size > MAX_INPUT_BYTES:
        raise ValueError("输入文件不存在或超过 8 MiB。")
    try:
        def reject_constant(_: str) -> None:
            raise ValueError("JSON 包含非有限数值。")

        value = json.loads(path.read_text(encoding="utf-8"), parse_constant=reject_constant)
    except (OSError, UnicodeError, json.JSONDecodeError) as exc:
        raise ValueError("无法读取 UTF-8 JSON 输入。") from exc
    if not isinstance(value, dict):
        raise ValueError("JSON 输入必须是对象。")
    return value


def failure_checks(case: dict[str, Any], actual: dict[str, Any]) -> list[str]:
    try:
        result = check_case(case, actual)
    except (KeyError, TypeError, ValueError, OverflowError) as exc:
        raise ValueError("案例或轨迹不符合评测契约。") from exc
    return sorted(item["check"] for item in result["checks"] if not item["pass"])


def contains_local_path(value: Any) -> bool:
    if isinstance(value, str):
        return bool(LOCAL_PATH.search(value))
    if isinstance(value, dict):
        return any(contains_local_path(key) or contains_local_path(item) for key, item in value.items())
    if isinstance(value, list):
        return any(contains_local_path(item) for item in value)
    return False


def canonical_digest(value: Any) -> str:
    data = json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False)
    return hashlib.sha256(data.encode("utf-8")).hexdigest()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source-cases", required=True, type=Path)
    parser.add_argument("--source-trace", required=True, type=Path)
    parser.add_argument("--case-id", required=True, help="ID of the original failing case")
    parser.add_argument("--reviewed-fixture", required=True, type=Path,
                        help="JSON with a synthetic case and actual object, reviewed for private data")
    parser.add_argument("--confirm-reviewed", action="store_true",
                        help="Confirm that the synthetic fixture was manually reviewed for private data")
    parser.add_argument("--output-dir", required=True, type=Path, help="New directory for the minimized artifacts")
    args = parser.parse_args()
    if not args.confirm_reviewed:
        parser.error("需要人工审核脱敏后的合成材料，并传入 --confirm-reviewed。")
    try:
        cases = validate_cases_payload(read_object(args.source_cases))
        trace = validate_trace_payload(read_object(args.source_trace), set(cases))
        if args.case_id not in cases or args.case_id not in trace:
            raise ValueError("找不到指定的原始案例或轨迹。")
        original_failures = failure_checks(cases[args.case_id], trace[args.case_id])
        if not original_failures:
            raise ValueError("指定的原始案例没有失败检查。")

        fixture = read_object(args.reviewed_fixture)
        if set(fixture) != {"case", "actual"} or not isinstance(fixture["case"], dict) or not isinstance(fixture["actual"], dict):
            raise ValueError("审核材料必须仅包含 case 和 actual 对象。")
        case, actual = fixture["case"], fixture["actual"]
        case_payload = {"version": 1, "cases": [case]}
        validated = validate_cases_payload(case_payload)
        new_id = next(iter(validated))
        trace_payload = {"version": 1, "results": [{"case_id": new_id, "actual": actual}]}
        validate_trace_payload(trace_payload, set(validated))
        if redact_trace_value(fixture) != fixture or contains_local_path(fixture):
            raise ValueError("审核材料含有常见凭证或本机路径，请先替换为合成内容。")
        if failure_checks(case, actual) != original_failures:
            raise ValueError("合成材料未复现相同的失败检查集合。")
        manifest = {"version": 1, "case_id": new_id, "failure_checks": original_failures,
                    "review": "user_confirmed_synthetic", "cases_sha256": canonical_digest(case_payload),
                    "trace_sha256": canonical_digest(trace_payload)}
        if args.output_dir.exists():
            raise ValueError("输出目录已存在，请选择新目录。")
        args.output_dir.mkdir(parents=True, exist_ok=False)
        for name, payload in (("cases.json", case_payload), ("trace.json", trace_payload), ("manifest.json", manifest)):
            with (args.output_dir / name).open("x", encoding="utf-8") as output:
                json.dump(payload, output, ensure_ascii=False, indent=2, allow_nan=False)
                output.write("\n")
    except SystemExit:
        parser.error("原始输入或审核材料不符合评测契约。")
    except (OSError, ValueError, OverflowError) as exc:
        parser.error(str(exc))
    print("已生成待审查的合成回归材料。")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
