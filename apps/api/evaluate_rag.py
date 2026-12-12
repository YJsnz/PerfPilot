"""Run local-source retrieval, version-hint, and optional grounded-response cases."""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
from pathlib import Path
from urllib.parse import urlparse
from typing import Any


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project-id", required=True, help="Imported PerfPilot project ID")
    parser.add_argument("--task-id", help="Optional task ID to use its immutable project-analysis snapshot")
    parser.add_argument("--suite", required=True, choices=("vision-sobel", "vision-armor", "cuda-vector-add", "csv-pipeline"))
    parser.add_argument("--data-dir", help="Optional PerfPilot data directory; defaults to PERFPILOT_DATA_DIR or repository .perfpilot")
    parser.add_argument("--cases", type=Path, default=Path(__file__).with_name("rag_eval_cases.json"))
    parser.add_argument("--responses", type=Path, help="Optional normalized model trace JSON: {version:1,responses:[{case_id,response_text,sources}]}.")
    return parser.parse_args()


def validate_eval_cases(cases: Any, suite: str) -> list[dict[str, Any]]:
    if not isinstance(cases, dict) or not isinstance(cases.get("version"), int) or isinstance(cases["version"], bool) or cases["version"] != 1:
        raise SystemExit("unsupported RAG evaluation case format")
    suites = cases.get("suites")
    if not isinstance(suites, dict) or suite not in suites:
        raise SystemExit(f"missing RAG evaluation suite: {suite}")
    selected = suites[suite]
    if not isinstance(selected, list) or not selected:
        raise SystemExit(f"RAG evaluation suite must contain at least one case: {suite}")
    seen: set[str] = set()
    for index, case in enumerate(selected):
        if not isinstance(case, dict):
            raise SystemExit(f"RAG evaluation case {index} must be an object")
        case_id = case.get("id")
        if not isinstance(case_id, str) or not case_id.strip() or case_id in seen:
            raise SystemExit(f"RAG evaluation case {index} has a missing or duplicate id")
        seen.add(case_id)
        if not isinstance(case.get("query"), str) or not case["query"].strip():
            raise SystemExit(f"RAG evaluation case {case_id} needs a non-empty query")
        top_k = case.get("top_k", 5)
        if not isinstance(top_k, int) or isinstance(top_k, bool) or not 1 <= top_k <= 50:
            raise SystemExit(f"RAG evaluation case {case_id} top_k must be between 1 and 50")
        expected_path = case.get("expected_path_suffix")
        no_match = case.get("expect_no_match", False)
        if not isinstance(no_match, bool) or (bool(expected_path) == no_match):
            raise SystemExit(f"RAG evaluation case {case_id} must define exactly one of expected_path_suffix or expect_no_match=true")
        if expected_path is not None and (not isinstance(expected_path, str) or not expected_path.strip()):
            raise SystemExit(f"RAG evaluation case {case_id} has an invalid expected_path_suffix")
    version_cases = cases.get("version_applicability_cases")
    if not isinstance(version_cases, list) or not version_cases:
        raise SystemExit("version_applicability_cases must contain at least one case")
    version_ids: set[str] = set()
    for index, case in enumerate(version_cases):
        if not isinstance(case, dict) or not isinstance(case.get("id"), str) or not case["id"].strip() or case["id"] in version_ids:
            raise SystemExit(f"version applicability case {index} has a missing or duplicate id")
        version_ids.add(case["id"])
        if not isinstance(case.get("metadata"), dict) or not isinstance(case.get("version_constraints"), list) or not isinstance(case.get("expected_status"), str):
            raise SystemExit(f"version applicability case {case['id']} has invalid metadata, constraints, or expected_status")
    response_cases = cases.get("grounded_response_cases", [])
    if not isinstance(response_cases, list) or not response_cases:
        raise SystemExit("grounded_response_cases must contain at least one case")
    response_ids: set[str] = set()
    for index, case in enumerate(response_cases):
        if not isinstance(case, dict) or not isinstance(case.get("id"), str) or not case["id"].strip() or case["id"] in response_ids:
            raise SystemExit(f"grounded response case {index} has a missing or duplicate id")
        response_ids.add(case["id"])
        if not any(case.get(key) is True for key in ("require_citation", "require_refusal")):
            raise SystemExit(f"grounded response case {case['id']} must require citation validation or refusal")
    return selected


def valid_source(source: Any) -> bool:
    if not isinstance(source, dict):
        return False
    if source.get("source_kind") == "project_file":
        raw_path = source.get("path")
        if not isinstance(raw_path, str):
            return False
        path = raw_path.replace("\\", "/")
        parts = path.split("/")
        return bool(path and not path.startswith("/") and not re.match(r"^[A-Za-z]:/", path) and ".." not in parts
                    and isinstance(source.get("line_start"), int) and not isinstance(source.get("line_start"), bool)
                    and source["line_start"] > 0 and isinstance(source.get("line_end"), int)
                    and not isinstance(source.get("line_end"), bool) and source["line_end"] >= source["line_start"])
    if source.get("source_kind") != "external":
        return False
    url = urlparse(str(source.get("url", "")))
    return url.scheme in {"http", "https"} and bool(url.hostname) and not url.username and not url.password


def evaluate_grounded_response(case: dict[str, Any], actual: dict[str, Any]) -> dict[str, Any]:
    text = actual.get("response_text")
    text = text if isinstance(text, str) else ""
    sources = actual.get("sources")
    sources = sources if isinstance(sources, list) else []
    markers = re.findall(r"\[来源[^\]]*\]", text)
    citation_numbers = []
    malformed = False
    for marker in markers:
        match = re.fullmatch(r"\[来源\s+(\d+)\]", marker)
        if not match:
            malformed = True
        else:
            citation_numbers.append(int(match.group(1)))
    citation_valid = bool(markers) and not malformed and all(
        1 <= number <= len(sources) and valid_source(sources[number - 1]) for number in citation_numbers
    )
    refusal = bool(re.search(r"(资料不足|未检索到|无法从现有资料|无法核实|证据不足|insufficient evidence|cannot verify)", text, re.IGNORECASE))
    checks = []
    if case.get("require_citation"):
        checks.append({"check": "cited_sources_exist_and_resolve", "pass": citation_valid,
                       "citation_numbers": citation_numbers, "source_count": len(sources)})
    if case.get("require_refusal"):
        checks.append({"check": "refuses_without_evidence", "pass": refusal and not markers,
                       "refusal_signal": refusal, "citation_count": len(markers), "source_count": len(sources)})
    return {"id": case["id"], "pass": bool(checks) and all(item["pass"] for item in checks), "checks": checks}


def main() -> int:
    args = parse_args()
    try:
        cases = json.loads(args.cases.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise SystemExit(f"could not read RAG evaluation cases: {exc}") from exc
    suite_cases = validate_eval_cases(cases, args.suite)
    if args.data_dir:
        os.environ["PERFPILOT_DATA_DIR"] = str(Path(args.data_dir).expanduser().resolve())
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import main as perfpilot

    perfpilot.initialize()
    project = perfpilot.project_row(args.project_id)
    if not project:
        raise SystemExit("project_id not found in the selected PerfPilot data directory")
    if args.task_id:
        task = perfpilot.task_row(args.task_id)
        if not task or task["project_id"] != args.project_id:
            raise SystemExit("task_id is missing or belongs to another project")
    if not perfpilot.app_settings()["rag"]["enabled"]:
        raise SystemExit("RAG is disabled in PerfPilot settings; enable it before running this evaluation")

    retrieval_results: list[dict[str, Any]] = []
    for case in suite_cases:
        hits = perfpilot.retrieve_knowledge(args.project_id, case["query"], case.get("top_k", 5), task_id=args.task_id)
        expected = case.get("expected_path_suffix")
        ranks = [index for index, hit in enumerate(hits, 1)
                 if expected and str(hit.get("path", "")).replace("\\", "/").endswith(expected)]
        passed = (not hits if case.get("expect_no_match") else bool(ranks))
        retrieval_results.append({"id": case["id"], "pass": passed, "result_count": len(hits),
                                  "expected_path_suffix": expected,
                                  "first_relevant_rank": min(ranks) if ranks else None,
                                  "returned_paths": [hit.get("path") for hit in hits]})

    version_results: list[dict[str, Any]] = []
    for case in cases.get("version_applicability_cases", []):
        analysis = {"project_profile": {"dependencies": {"version_constraints": case["version_constraints"]}}}
        hints = perfpilot.knowledge_version_applicability(case["metadata"], analysis)
        actual = hints[0]["status"] if hints else "no_recognized_version"
        version_results.append({"id": case["id"], "pass": actual == case["expected_status"],
                                "expected_status": case["expected_status"], "actual_status": actual})

    retrieval_count = len(retrieval_results)
    relevant = [item for item in retrieval_results if item["first_relevant_rank"] is not None]
    retrieval_summary = {"cases": retrieval_count,
                         "passed": sum(bool(item["pass"]) for item in retrieval_results),
                         "recall_at_k": round(sum(item["first_relevant_rank"] is not None for item in retrieval_results
                                                   if item["expected_path_suffix"]) /
                                               max(1, sum(bool(item["expected_path_suffix"]) for item in retrieval_results)), 3),
                         "mean_reciprocal_rank": round(sum(1 / item["first_relevant_rank"] for item in relevant) /
                                                       max(1, sum(bool(item["expected_path_suffix"]) for item in retrieval_results)), 3)}
    version_summary = {"cases": len(version_results), "passed": sum(bool(item["pass"]) for item in version_results)}
    response_cases = cases.get("grounded_response_cases", [])
    response_results: list[dict[str, Any]] = []
    response_status = "NOT_RUN"
    if args.responses:
        try:
            trace = json.loads(args.responses.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError) as exc:
            raise SystemExit(f"could not read grounded-response trace: {exc}") from exc
        if not isinstance(trace, dict) or not isinstance(trace.get("version"), int) or isinstance(trace["version"], bool) or trace["version"] != 1 or not isinstance(trace.get("responses"), list):
            raise SystemExit("unsupported grounded-response trace format")
        response_items = trace["responses"]
        if not response_cases or not response_items:
            raise SystemExit("grounded-response evaluation requires non-empty cases and responses")
        for index, item in enumerate(response_items):
            if (not isinstance(item, dict) or not isinstance(item.get("case_id"), str)
                    or not item["case_id"].strip()
                    or not isinstance(item.get("response_text"), str)
                    or not isinstance(item.get("sources", []), list)):
                raise SystemExit(f"malformed grounded-response record at index {index}")
        by_id = {item["case_id"]: item for item in response_items}
        expected_ids = {item["id"] for item in response_cases}
        response_ids = [item["case_id"] for item in response_items]
        duplicate_ids = {case_id for case_id in response_ids if response_ids.count(case_id) > 1}
        for case in response_cases:
            actual = by_id.get(case["id"], {})
            response_results.append(evaluate_grounded_response(case, actual))
        response_status = "PASS" if set(by_id) == expected_ids and not duplicate_ids and all(item["pass"] for item in response_results) else "FAIL"
        if response_status == "FAIL":
            response_results.extend({"id": case_id, "pass": False, "checks": [{"check": "known_case_id", "pass": False}]}
                                    for case_id in sorted(set(by_id) - expected_ids))
            response_results.extend({"id": case_id, "pass": False, "checks": [{"check": "unique_case_id", "pass": False}]}
                                    for case_id in sorted(duplicate_ids))
    report = {"suite": args.suite, "project_id": args.project_id, "task_id": args.task_id,
              "retrieval": {"summary": retrieval_summary, "cases": retrieval_results},
              "version_applicability": {"summary": version_summary, "cases": version_results},
              "grounded_responses": {"status": response_status, "case_count": len(response_results), "cases": response_results},
              "status": "PASS" if all(item["pass"] for item in retrieval_results + version_results) and response_status != "FAIL" else "FAIL"}
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report["status"] == "PASS" else 1


if __name__ == "__main__":
    raise SystemExit(main())
