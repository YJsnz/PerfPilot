"""Evaluate the generic examples with PerfPilot's local patch validator and Runner.

No model requests are made. All project copies, builds and database records are
temporary. Use --output to retain the measured evidence as JSON.
"""
from __future__ import annotations

import argparse
import gc
import json
import os
from pathlib import Path
import shutil
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
EXAMPLES = {
    "vision-sobel": {"command": ["python", "main.py", "samples/checkerboard.pgm",
                                  "--output", "artifacts/edges.pgm"]},
    "csv-pipeline": {"command": ["python", "main.py", "samples/events.csv",
                                 "--output", "artifacts/summary.json"]},
    "cuda-vector-add": {"build": ["nvcc", "-O2", "main.cu", "-o", "vector_add.exe"],
                        "command": ["vector_add.exe"]},
    "cuda-transpose": {"build": ["nvcc", "-O2", "main.cu", "-o", "transpose.exe"],
                       "command": ["transpose.exe"]},
}


def evaluate(api, name: str, work: Path, runs: int, memcheck: bool) -> dict:
    spec = EXAMPLES[name]
    work.mkdir()
    baseline, candidate = work / "baseline", work / "candidate"
    api.snapshot_directory(ROOT / "examples" / name, baseline)
    # Generated outputs are irrelevant to this comparison.
    if (baseline / "artifacts").is_dir():
        shutil.rmtree(baseline / "artifacts")
    patch = (ROOT / "examples" / "optimization-patches" / f"{name}.patch").read_text(encoding="utf-8")
    integrity = api.apply_trial_patch(baseline, candidate, patch)
    checks = {}
    if "build" in spec:
        host, env = api.cuda_host_toolchain()
        if not host or not api.executable_path("nvcc"):
            raise RuntimeError("CUDA requires nvcc and a compatible C++ host compiler")
        for label, tree in (("baseline", baseline), ("candidate", candidate)):
            command, backend = api.prepare_configured_command(spec["build"], tree, {})
            result = api.run_one(command, tree, 180, "total_runtime_ms", command_env=env,
                                 isolation_backend=backend)
            if not result["ok"]:
                raise RuntimeError(f"{label} build failed: {result.get('stderr', '')[:1000]}")
            if memcheck:
                sanitizer = api.executable_path("compute-sanitizer")
                if not sanitizer:
                    raise RuntimeError("Compute Sanitizer is unavailable")
                args = (["--rows", "37", "--cols", "65", "--repeats", "2"] if name == "cuda-transpose"
                        else ["--batches", "1"])
                binary = tree / spec["command"][0]
                result = api.run_one([sanitizer, "--tool", "memcheck", "--error-exitcode", "99",
                                      str(binary), *args], tree, 180, "total_runtime_ms", command_env=env)
                checks[label] = {"passed": result["ok"], "exit_code": result.get("exit_code"),
                                 "stderr": result.get("stderr", "")[-1000:]}
                if not result["ok"]:
                    raise RuntimeError(f"{label} memcheck failed: {checks[label]}")
    task_id = f"example-{name}"
    with api.connect() as db:
        db.execute("INSERT INTO projects VALUES(?,?,?,?,?)", (task_id, name, str(baseline), "{}", api.now()))
        db.execute("INSERT INTO tasks VALUES(?,?,?,?,?)", (task_id, task_id, "{}", "FINAL_REVIEW", api.now()))
    db.close()
    config = {"metric": "total_runtime_ms", "objective": "minimize",
              "requested_primary_metric": "total_runtime_ms",
              "metric_contract": api.optimization_metric_contract("total_runtime_ms"),
              "timeout_seconds": 120, "warmup_runs": 1, "measure_runs": runs,
              "verification_type": "match_baseline_output"}
    reference = api.measure(task_id, "baseline", spec["command"], baseline, config)
    trial = api.measure(task_id, "candidate", spec["command"], candidate, config,
                        reference_fingerprints=reference["output_fingerprints"],
                        reference_environment_signature=reference["benchmark_environment_signature"])
    comparable = trial["comparison_status"] == "comparable"
    valid = (reference["performance_status"] == trial["performance_status"] == "MEASURED"
             and reference["correctness_status"] == trial["correctness_status"] == "PASS" and comparable)
    improvement = (api.objective_improvement_percent(reference["median"], trial["median"], "minimize")
                   if valid else None)
    gate = api.candidate_uncertainty_gate(reference, trial, "minimize") if valid else {"status": "inconclusive"}
    def summary(result):
        keys = ("experiment_id", "performance_status", "correctness_status", "comparison_status",
                "median", "p95", "samples", "output_fingerprints", "errors",
                "benchmark_environment_signature")
        return {key: result.get(key) for key in keys}
    return {"example": name, "candidate_origin": "local_reference_patch",
            "patch_integrity": integrity, "baseline": summary(reference), "candidate": summary(trial),
            "improvement_percent": improvement, "uncertainty_gate": gate,
            "promotion_eligible": bool(valid and improvement is not None and improvement >= 2
                                       and gate["status"] == "supported"),
            "memcheck": checks, "environment": reference["benchmark_environment"]}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--examples", nargs="+", choices=EXAMPLES, default=list(EXAMPLES))
    parser.add_argument("--runs", type=int, default=7, choices=range(5, 21), metavar="5..20")
    parser.add_argument("--memcheck", action="store_true", help="Run CUDA memcheck on both versions")
    parser.add_argument("--output", type=Path, help="Save full evidence JSON to this path")
    args = parser.parse_args()
    results = []
    with tempfile.TemporaryDirectory(prefix="perfpilot-examples-") as directory:
        work = Path(directory)
        os.environ["PERFPILOT_DATA_DIR"] = str(work / "data")
        sys.path.insert(0, str(ROOT))
        from apps.api import main as api
        api.initialize()
        for name in args.examples:
            print(f"Running {name}...", flush=True)
            try:
                result = evaluate(api, name, work / name, args.runs, args.memcheck)
                print(f"  baseline={result['baseline']['median']} ms, "
                      f"candidate={result['candidate']['median']} ms, "
                      f"correctness={result['candidate']['correctness_status']}, "
                      f"improvement={result['improvement_percent']}%, "
                      f"gate={result['uncertainty_gate']['status']}", flush=True)
            except (OSError, ValueError, RuntimeError) as exc:
                result = {"example": name, "error": str(exc)}
                print(f"  failed: {exc}", flush=True)
            results.append(result)
        gc.collect()
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(json.dumps(results, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    return int(any("error" in result or not result.get("promotion_eligible") for result in results))


if __name__ == "__main__":
    raise SystemExit(main())
