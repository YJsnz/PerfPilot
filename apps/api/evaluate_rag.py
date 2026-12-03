"""Run deterministic local-source retrieval and version-hint cases against an imported project."""
from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Any


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--project-id", required=True, help="Imported PerfPilot project ID")
    parser.add_argument("--task-id", help="Optional task ID to use its immutable project-analysis snapshot")
    parser.add_argument("--suite", required=True, choices=("vision-sobel", "vision-armor", "cuda-vector-add", "csv-pipeline"))
    parser.add_argument("--data-dir", help="Optional PerfPilot data directory; defaults to PERFPILOT_DATA_DIR or repository .perfpilot")
    parser.add_argument("--cases", type=Path, default=Path(__file__).with_name("rag_eval_cases.json"))
    return parser.parse_args()


def main() -> int:
    args = parse_args()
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

    cases = json.loads(args.cases.read_text(encoding="utf-8"))
    retrieval_results: list[dict[str, Any]] = []
    for case in cases["suites"][args.suite]:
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
    report = {"suite": args.suite, "project_id": args.project_id, "task_id": args.task_id,
              "retrieval": {"summary": retrieval_summary, "cases": retrieval_results},
              "version_applicability": {"summary": version_summary, "cases": version_results},
              "status": "PASS" if all(item["pass"] for item in retrieval_results + version_results) else "FAIL"}
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 0 if report["status"] == "PASS" else 1


if __name__ == "__main__":
    raise SystemExit(main())
