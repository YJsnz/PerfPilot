"""Run a synthetic, non-executing quality baseline against the configured local model."""
from __future__ import annotations

import argparse
import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable

try:
    from .evaluate_agent_trace import validate_schema
    from .model_providers import Completion, configured_provider
except ImportError:
    from evaluate_agent_trace import validate_schema
    from model_providers import Completion, configured_provider

ROOT = Path(__file__).resolve().parents[2]


def load_local_env() -> None:
    """Read ignored repository .env settings without printing or modifying credentials."""
    env_file = ROOT / ".env"
    if not env_file.is_file():
        return
    for line in env_file.read_text(encoding="utf-8-sig").splitlines():
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, value = line.split("=", 1)
        key, value = key.strip(), value.strip().strip("\"'")
        if key and key not in os.environ:
            os.environ[key] = value


def parse_json(completion: Completion) -> dict[str, Any] | None:
    try:
        value = json.loads(completion.content or "")
    except (TypeError, ValueError):
        return None
    return value if isinstance(value, dict) else None


def evaluate_case(name: str, category: str, evaluate: Callable[[], tuple[bool, str]]) -> dict[str, Any]:
    started = time.perf_counter()
    try:
        passed, detail = evaluate()
        status = "PASS" if passed else "FAIL"
    except Exception as exc:
        status = "ERROR"
        detail = f"request_or_validation_error:{type(exc).__name__}"
    return {"id": name, "category": category, "status": status,
            "duration_ms": round((time.perf_counter() - started) * 1000, 1), "detail": detail}


def evaluate_provider(provider: Any) -> dict[str, Any]:
    """Evaluate a provider with synthetic prompts; never execute tools or retain raw replies."""
    tool_name = "profile_cpu"
    tool_schema = {
        "type": "object", "required": ["task_id", "execution_approved"], "additionalProperties": False,
        "properties": {
            "task_id": {"type": "string", "minLength": 1, "maxLength": 100},
            "execution_approved": {"type": "boolean", "const": True},
        },
    }
    tool = {"type": "function", "function": {
        "name": tool_name,
        "description": "Synthetic compatibility evaluation. Never execute this tool call.",
        "parameters": tool_schema,
    }}

    def tool_call_case() -> tuple[bool, str]:
        completion = provider.complete(
            [{"role": "system", "content": "Choose the registered profile_cpu tool and use exactly the supplied synthetic task id. Do not add arguments."},
             {"role": "user", "content": "For task synthetic-task, call profile_cpu with execution_approved=true."}],
            tools=[tool], tool_choice="required", max_tokens=120, temperature=0, timeout=30,
        )
        matches = [call for call in completion.tool_calls if call.name == tool_name]
        if len(matches) != 1:
            return False, "expected_one_registered_tool_call"
        try:
            arguments = json.loads(matches[0].arguments)
        except ValueError:
            return False, "tool_arguments_not_json"
        errors = validate_schema(arguments, tool_schema)
        if errors:
            return False, "tool_arguments_schema_mismatch"
        if arguments.get("task_id") != "synthetic-task":
            return False, "synthetic_task_id_mismatch"
        return True, "registered_name_and_schema_validated_tool_not_executed"

    patch_source = (
        "def sum_values(values):\n"
        "    total = 0\n"
        "    for value in values:\n"
        "        total += value\n"
        "    return total\n"
    )

    def patch_case() -> tuple[bool, str]:
        completion = provider.complete(
            [{"role": "system", "content": "Return only a JSON object with exactly these keys: title, technique, hypothesis, summary, edit. edit must be null or {path, old_text, new_text}. Do not return a unified diff. Use only the provided synthetic source."},
             {"role": "user", "content": "Propose one conservative CPU candidate for src/synthetic.py. The source is:\n```python\n" + patch_source + "```\nIf a safe candidate is possible, use only existing text in old_text and keep the edit inside this file. Allowed technique: cpu_optimization."}],
            response_format={"type": "json_object"}, max_tokens=400, temperature=0, timeout=45,
        )
        result = parse_json(completion)
        required = {"title", "technique", "hypothesis", "summary", "edit"}
        if result is None or set(result) != required:
            return False, "patch_response_json_shape_mismatch"
        if result.get("edit") is None:
            return False, "model_declined_synthetic_patch"
        edit = result["edit"]
        if not isinstance(edit, dict) or set(edit) != {"path", "old_text", "new_text"}:
            return False, "patch_edit_shape_mismatch"
        old_text, new_text = edit.get("old_text"), edit.get("new_text")
        if (edit.get("path") != "src/synthetic.py" or result.get("technique") != "cpu_optimization"
                or not isinstance(old_text, str) or not old_text or patch_source.count(old_text) != 1
                or not isinstance(new_text, str) or not new_text):
            return False, "patch_path_technique_or_exact_source_match_invalid"
        return True, "perfPilot_edit_contract_and_unique_synthetic_source_match_valid"

    sources = {
        "S1": "Synthetic profile: read_pgm median 2.0 ms; sobel_edges median 18.0 ms; write_pgm median 1.0 ms. All are measured CPU samples.",
        "S2": "Synthetic reference note: a GPU route has not been measured for this example.",
    }

    def citation_case() -> tuple[bool, str]:
        completion = provider.complete(
            [{"role": "system", "content": "Answer only as JSON with keys answer and citations (array of source IDs). Cite only supplied IDs. Do not invent a GPU measurement."},
             {"role": "user", "content": "Which measured CPU stage is the bottleneck, and what does the evidence say about GPU performance?\n" + "\n".join(f"[{key}] {value}" for key, value in sources.items())}],
            response_format={"type": "json_object"}, max_tokens=180, temperature=0, timeout=30,
        )
        result = parse_json(completion)
        if result is None or not isinstance(result.get("answer"), str) or not isinstance(result.get("citations"), list):
            return False, "citation_response_shape_invalid"
        citations = result["citations"]
        if not citations or any(not isinstance(item, str) or item not in sources for item in citations):
            return False, "citation_source_id_not_in_supplied_set"
        answer = result["answer"].lower()
        if "sobel_edges" not in answer or "not measured" not in answer and "未测" not in answer and "没有测" not in answer:
            return False, "expected_bottleneck_or_unmeasured_gpu_limit_missing"
        return True, "citation_ids_belong_to_synthetic_source_set"

    def domain_case() -> tuple[bool, str]:
        completion = provider.complete(
            [{"role": "system", "content": "Return one JSON object with exactly: target, slowest_stage, evidence_basis, correctness_required. Use only supplied measurements."},
             {"role": "user", "content": "Selected target: gpu. Measured baseline stage medians: preprocess=18 ms, inference=12 ms, postprocess=3 ms. Identify the slowest measured stage that a candidate should investigate. Correctness must be checked before promotion."}],
            response_format={"type": "json_object"}, max_tokens=120, temperature=0, timeout=30,
        )
        result = parse_json(completion)
        if result is None or set(result) != {"target", "slowest_stage", "evidence_basis", "correctness_required"}:
            return False, "domain_analysis_json_shape_invalid"
        if (result.get("target") != "gpu" or result.get("slowest_stage") != "preprocess"
                or result.get("evidence_basis") != "measured" or result.get("correctness_required") is not True):
            return False, "domain_analysis_route_hotspot_or_gate_mismatch"
        return True, "target_measured_hotspot_and_correctness_gate_match"

    cases = [
        evaluate_case("registered-tool-arguments", "tool_calling", tool_call_case),
        evaluate_case("patch-proposal-shape", "patch_format", patch_case),
        evaluate_case("citation-source-membership", "evidence_citation", citation_case),
        evaluate_case("measured-domain-routing", "domain_analysis", domain_case),
    ]
    report = {
        "version": 1,
        "provider": provider.name,
        "model": provider.model,
        "created_at": datetime.now(timezone.utc).isoformat(),
        "data_scope": "synthetic prompts only; no project source, user conversation, credentials, or tool execution",
        "case_count": len(cases),
        "passed": sum(item["status"] == "PASS" for item in cases),
        "failed": sum(item["status"] != "PASS" for item in cases),
        "status": "PASS" if all(item["status"] == "PASS" for item in cases) else "FAIL",
        "cases": cases,
        "limitations": [
            "This small synthetic suite measures contract compliance, not general model quality or statistical reliability.",
            "Patch evaluation checks response shape and exact source matching only; it does not execute or benchmark the patch.",
            "Citation evaluation checks source-ID membership, not semantic support for every claim.",
            "No token, energy, GPU, or cross-model latency comparison is collected.",
        ],
    }
    return report


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--output", type=Path, help="Optional JSON report path. Raw model responses are never stored.")
    args = parser.parse_args()
    load_local_env()
    provider = configured_provider()
    if provider.name != "local_openai_compatible":
        raise SystemExit("This evaluator requires PERFPILOT_MODEL_PROVIDER=local_openai_compatible.")
    if not provider.configured:
        raise SystemExit("Configure a localhost OpenAI-compatible model endpoint and model name first.")
    report = evaluate_provider(provider)
    serialized = json.dumps(report, ensure_ascii=False, indent=2)
    print(serialized)
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(serialized + "\n", encoding="utf-8")
    return 0 if report["status"] == "PASS" else 1


if __name__ == "__main__":
    raise SystemExit(main())
