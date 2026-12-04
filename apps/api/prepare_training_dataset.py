"""Validate and freeze a manually reviewed, provenance-tagged local training corpus."""
from __future__ import annotations

import argparse
import hashlib
import json
import os
import re
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any
from urllib.parse import urlsplit

try:
    from .evaluate_agent_trace import redact_trace_value
except ImportError:  # Support `python apps/api/prepare_training_dataset.py`.
    from evaluate_agent_trace import redact_trace_value


SPLITS = {"train", "validation", "test"}
SOURCE_TYPES = {"public_dataset", "maintainer_authored", "user_opt_in"}
CONSENT_TYPES = {"public_license", "maintainer_authored", "explicit_opt_in"}
OUTCOMES = {"success", "failure"}
SAMPLE_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$")
OPAQUE_ID = re.compile(r"^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$")
MAX_INPUT_BYTES = 25 * 1024 * 1024
MAX_RECORDS = 10_000
MAX_SAMPLE_BYTES = 256 * 1024


def canonical_json(value: Any) -> bytes:
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"),
                      allow_nan=False).encode("utf-8")


def sha256_bytes(value: bytes) -> str:
    return hashlib.sha256(value).hexdigest()


def read_json(path: Path, label: str) -> tuple[Any, bytes]:
    if path.stat().st_size > MAX_INPUT_BYTES:
        raise ValueError(f"{label} exceeds the {MAX_INPUT_BYTES // (1024 * 1024)} MiB input limit.")
    raw = path.read_bytes()
    try:
        value = json.loads(raw.decode("utf-8-sig"))
    except (UnicodeError, json.JSONDecodeError) as exc:
        raise ValueError(f"{label} must be valid UTF-8 JSON ({type(exc).__name__}).") from None
    return value, raw


def validate_source_ref(value: Any) -> bool:
    if not isinstance(value, str) or not value.strip() or len(value) > 240:
        return False
    reference = value.strip()
    if reference.startswith(("https://", "http://")):
        try:
            parsed = urlsplit(reference)
            return (parsed.scheme == "https" and bool(parsed.hostname)
                    and not parsed.username and not parsed.password
                    and not any(character.isspace() for character in reference))
        except ValueError:
            return False
    return bool(OPAQUE_ID.fullmatch(reference))


def validate_records(payload: Any, evaluation_case_ids: set[str]) -> tuple[list[dict[str, Any]], dict[str, int]]:
    if not isinstance(payload, dict) or payload.get("schema_version") != 1:
        raise ValueError("Input must be an object with schema_version=1.")
    dataset_id, dataset_version = payload.get("dataset_id"), payload.get("dataset_version")
    if not isinstance(dataset_id, str) or not OPAQUE_ID.fullmatch(dataset_id):
        raise ValueError("dataset_id must be a non-identifying stable label (letters, digits, dot, underscore, hyphen).")
    if not isinstance(dataset_version, str) or not OPAQUE_ID.fullmatch(dataset_version):
        raise ValueError("dataset_version must be a non-identifying version label.")
    records = payload.get("records")
    if not isinstance(records, list) or not records:
        raise ValueError("records must be a non-empty array.")
    if len(records) > MAX_RECORDS:
        raise ValueError(f"records may contain at most {MAX_RECORDS} samples.")

    errors: list[str] = []
    accepted: list[dict[str, Any]] = []
    split_counts = {split: 0 for split in sorted(SPLITS)}
    ids: set[str] = set()
    content_hashes: dict[str, str] = {}
    group_splits: dict[str, str] = {}

    for index, record in enumerate(records):
        label = f"records[{index}]"
        if not isinstance(record, dict):
            errors.append(f"{label}: expected object")
            continue
        if set(record) != {"sample_id", "split", "source_group", "provenance", "review",
                           "input", "target", "outcome", "scenario"}:
            errors.append(f"{label}: fields must match the documented record schema exactly")
            continue
        sample_id, split = record.get("sample_id"), record.get("split")
        source_group, source = record.get("source_group"), record.get("provenance")
        review, input_value, target = record.get("review"), record.get("input"), record.get("target")
        outcome, scenario = record.get("outcome"), record.get("scenario")
        valid = True
        if not isinstance(sample_id, str) or not SAMPLE_ID.fullmatch(sample_id) or sample_id in ids:
            errors.append(f"{label}: sample_id is invalid or duplicated")
            valid = False
        elif sample_id in evaluation_case_ids:
            errors.append(f"{label}: sample_id collides with a frozen evaluation case id")
            valid = False
        else:
            ids.add(sample_id)
        if split not in SPLITS:
            errors.append(f"{label}: split must be train, validation, or test")
            valid = False
        if not isinstance(source_group, str) or not OPAQUE_ID.fullmatch(source_group):
            errors.append(f"{label}: source_group must be an opaque, non-identifying label")
            valid = False
        elif split in SPLITS:
            previous = group_splits.setdefault(source_group, split)
            if previous != split:
                errors.append(f"{label}: source_group appears in both {previous} and {split}")
                valid = False
        if not isinstance(source, dict):
            errors.append(f"{label}: provenance object is required")
            valid = False
        else:
            if set(source) != {"source_type", "source_ref", "license", "consent"}:
                errors.append(f"{label}: provenance fields must match the documented schema exactly")
                valid = False
            if source.get("source_type") not in SOURCE_TYPES:
                errors.append(f"{label}: provenance.source_type is unsupported")
                valid = False
            if not validate_source_ref(source.get("source_ref")):
                errors.append(f"{label}: provenance.source_ref must be a URL or opaque non-path reference")
                valid = False
            license_name, consent = source.get("license"), source.get("consent")
            if not isinstance(license_name, str) or not license_name.strip() or len(license_name) > 120:
                errors.append(f"{label}: an explicit license or grant label is required")
                valid = False
            if consent not in CONSENT_TYPES:
                errors.append(f"{label}: provenance.consent must record public license, maintainer authorship, or explicit opt-in")
                valid = False
            expected_consent = {"public_dataset": "public_license",
                                "maintainer_authored": "maintainer_authored",
                                "user_opt_in": "explicit_opt_in"}.get(source.get("source_type"))
            if expected_consent and consent != expected_consent:
                errors.append(f"{label}: consent basis must match the declared source type")
                valid = False
        if (not isinstance(review, dict)
                or set(review) != {"human_reviewed", "redaction_reviewed", "private_data_reviewed"}
                or any(review.get(key) is not True for key in
                       ("human_reviewed", "redaction_reviewed", "private_data_reviewed"))):
            errors.append(f"{label}: human, redaction, and private-data review attestations must all be true")
            valid = False
        if not isinstance(input_value, dict) or not input_value:
            errors.append(f"{label}: non-empty input object is required")
            valid = False
        if not isinstance(target, dict) or not target:
            errors.append(f"{label}: non-empty target object is required")
            valid = False
        if outcome not in OUTCOMES:
            errors.append(f"{label}: outcome must be success or failure; inconclusive runs are excluded")
            valid = False
        if not isinstance(scenario, str) or not scenario.strip() or len(scenario) > 240:
            errors.append(f"{label}: a bounded scenario label is required")
            valid = False

        if valid:
            try:
                encoded_content = canonical_json({"input": input_value, "target": target})
            except (TypeError, ValueError, RecursionError):
                errors.append(f"{label}: input/target must contain finite JSON values")
                valid = False
            else:
                if len(encoded_content) > MAX_SAMPLE_BYTES:
                    errors.append(f"{label}: combined input/target exceeds the {MAX_SAMPLE_BYTES // 1024} KiB sample limit")
                    valid = False
                encoded_record = canonical_json(record).decode("utf-8")
                if redact_trace_value(encoded_record) != encoded_record:
                    errors.append(f"{label}: common credential pattern detected; remove it before curation")
                    valid = False
                digest = sha256_bytes(encoded_content)
                if digest in content_hashes:
                    errors.append(f"{label}: duplicate input/target content also appears as {content_hashes[digest]}")
                    valid = False
                else:
                    content_hashes[digest] = sample_id
        if valid:
            accepted.append(record)
            split_counts[split] += 1

    for split in sorted(SPLITS):
        if split_counts[split] == 0:
            errors.append(f"split {split} must contain at least one reviewed sample")
    if errors:
        raise ValueError("Dataset rejected:\n- " + "\n- ".join(errors))
    return accepted, split_counts


def validate_evaluation_report(path: Path) -> dict[str, Any]:
    report, raw = read_json(path, "evaluation report")
    if not isinstance(report, dict) or report.get("status") != "PASS":
        raise ValueError("Freeze requires a previously generated evaluation report with status PASS.")
    case_count = report.get("case_count")
    cases = report.get("cases")
    if (not isinstance(case_count, int) or isinstance(case_count, bool) or case_count < 1
            or not isinstance(cases, list) or len(cases) != case_count):
        raise ValueError("Evaluation report must include a non-empty, counted case list.")
    case_ids: set[str] = set()
    for case in cases:
        if not isinstance(case, dict) or not (case.get("pass") is True or case.get("status") == "PASS"):
            raise ValueError("Every case in the evaluation baseline must pass before freezing.")
        case_id = case.get("id")
        if not isinstance(case_id, str) or not SAMPLE_ID.fullmatch(case_id) or case_id in case_ids:
            raise ValueError("Every evaluation case must have a unique, valid id before freezing.")
        case_ids.add(case_id)
    return {"version": report.get("version"), "case_count": case_count,
            "status": "PASS", "sha256": sha256_bytes(raw), "case_ids": sorted(case_ids)}


def freeze_manifest(output: Path, manifest: dict[str, Any]) -> None:
    output = output.resolve()
    output.parent.mkdir(parents=True, exist_ok=True)
    if output.exists():
        raise ValueError("Refusing to replace an existing dataset manifest; create a new dataset version/path.")
    canonical = canonical_json(manifest)
    frozen = {**manifest, "dataset_sha256": sha256_bytes(canonical)}
    serialized = json.dumps(frozen, ensure_ascii=False, indent=2, allow_nan=False) + "\n"
    temp_path: Path | None = None
    try:
        with tempfile.NamedTemporaryFile("w", encoding="utf-8", newline="\n", dir=output.parent,
                                         prefix=f".{output.name}.", suffix=".tmp", delete=False) as handle:
            temp_path = Path(handle.name)
            handle.write(serialized)
            handle.flush()
            os.fsync(handle.fileno())
        try:
            # Same-directory hard-link creation is atomic and fails if the target exists.
            os.link(temp_path, output)
        except FileExistsError:
            raise ValueError("Refusing to replace an existing dataset manifest.") from None
    finally:
        if temp_path is not None and temp_path.exists():
            temp_path.unlink()


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", required=True, type=Path, help="Manually annotated JSON corpus (kept local).")
    parser.add_argument("--freeze", action="store_true", help="Write a new immutable manifest after a passing evaluation baseline is supplied.")
    parser.add_argument("--baseline-report", type=Path, help="Previously generated PASS report from an offline evaluator; required with --freeze.")
    parser.add_argument("--output", type=Path, help="New manifest path; required with --freeze and must not already exist.")
    args = parser.parse_args()
    if args.freeze and (not args.output or not args.baseline_report):
        parser.error("--freeze requires both --baseline-report and --output")
    if not args.freeze and (args.output or args.baseline_report):
        parser.error("--output and --baseline-report are accepted only with --freeze")
    try:
        payload, _ = read_json(args.input, "input corpus")
        evaluation = validate_evaluation_report(args.baseline_report) if args.freeze else None
        records, split_counts = validate_records(payload, set(evaluation["case_ids"]) if evaluation else set())
        if not args.freeze:
            print(json.dumps({"status": "VALIDATED_NOT_FROZEN", "record_count": len(records),
                              "split_counts": split_counts, "dataset_id": payload["dataset_id"],
                              "data_scope": "local only; no model or network calls"}, ensure_ascii=False, indent=2))
            return 0
        input_resolved = args.input.resolve()
        baseline_resolved = args.baseline_report.resolve()
        output_resolved = args.output.resolve()
        if output_resolved in {input_resolved, baseline_resolved}:
            raise ValueError("Output path must not replace the input corpus or evaluation report.")
        manifest = {
            "manifest_version": 1,
            "dataset_id": payload["dataset_id"],
            "dataset_version": payload["dataset_version"],
            "status": "frozen",
            "frozen_at": datetime.now(timezone.utc).isoformat(),
            "record_count": len(records),
            "split_counts": split_counts,
            "split_policy": "source_group_disjoint; exact input-target duplicates rejected across the full corpus",
            "evaluation_baseline": evaluation,
            "records": records,
        }
        freeze_manifest(args.output, manifest)
        print(json.dumps({"status": "FROZEN", "dataset_id": manifest["dataset_id"],
                          "dataset_version": manifest["dataset_version"], "record_count": len(records),
                          "split_counts": split_counts, "dataset_sha256": sha256_bytes(canonical_json(manifest)),
                          "evaluation_baseline_sha256": evaluation["sha256"],
                          "output": str(output_resolved),
                          "data_scope": "local only; no model or network calls"}, ensure_ascii=False, indent=2))
        return 0
    except (OSError, ValueError) as exc:
        raise SystemExit(str(exc)) from None


if __name__ == "__main__":
    raise SystemExit(main())
