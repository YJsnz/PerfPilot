# Local-model training data admission

This document describes a local-only curation gate for a possible future PerfPilot fine-tuning stage. It is not a data collector, model trainer, or a claim that the repository currently contains an approved training corpus.

## What the tool does

`apps/api/prepare_training_dataset.py` reads a manually annotated UTF-8 JSON file and either validates it or freezes a new manifest. It makes no model or network calls and does not execute project code. Keep the source corpus and frozen manifest in local ignored storage; never commit private project traces or credentials.

Validation requires:

- A dataset ID/version and unique sample IDs.
- A `train`, `validation`, or `test` assignment for every record, with all three splits represented.
- An opaque `source_group`; records from one group cannot cross splits, reducing source-level leakage.
- Provenance type, an explicit license/grant label, a matching consent basis, and either an HTTPS source URL or an opaque non-path reference. User-provided records require explicit opt-in.
- Human review, redaction review, and private-data review attestations on each record.
- Non-empty JSON input and target, a bounded scenario label, and a `success` or `failure` outcome. Inconclusive traces are excluded.
- No exact duplicate input/target pair across the full corpus, no case-ID collision with the supplied evaluation report, and no credential pattern recognized by the shared trace redactor.

The input is capped at 25 MiB, 10,000 records and 256 KiB combined input/target content per sample. Unknown record/provenance/review fields are rejected so unreviewed metadata cannot be silently carried into the frozen manifest. The review flags are curator attestations, not cryptographic proof. Credential scanning covers common patterns only; it cannot establish that arbitrary source text is private-data-free. Only submit material whose collection and use are authorized, and review the actual content before freezing.

## Input shape

Example structure (placeholder values only; this is not a training sample):

```json
{
  "schema_version": 1,
  "dataset_id": "agent-curation",
  "dataset_version": "v1",
  "records": [
    {
      "sample_id": "sample-train-001",
      "split": "train",
      "source_group": "public-source-a",
      "provenance": {
        "source_type": "public_dataset",
        "source_ref": "https://example.org/dataset-card",
        "license": "CC-BY-4.0",
        "consent": "public_license"
      },
      "review": {
        "human_reviewed": true,
        "redaction_reviewed": true,
        "private_data_reviewed": true
      },
      "scenario": "placeholder scenario label",
      "outcome": "success",
      "input": {"placeholder": "replace with approved synthetic or licensed content"},
      "target": {"placeholder": "replace with reviewed expected behavior"}
    }
  ]
}
```

Each source group must stay in a single split. The validator intentionally requires at least one record per split; a real training effort should use substantially larger, representative corpora and a separately reviewed split policy.

## Use

Validate only:

```powershell
python apps/api/prepare_training_dataset.py --input path/to/local-corpus.json
```

Freeze a new manifest only after an offline evaluator has produced a passing report:

```powershell
python apps/api/prepare_training_dataset.py `
  --input path/to/local-corpus.json `
  --freeze `
  --baseline-report path/to/passing-evaluation-report.json `
  --output path/to/new-frozen-manifest.json
```

The report must have a passing status, a complete case count, unique case IDs, and a pass result for every case. The manifest records the report's SHA-256, split counts and a content digest. Existing output paths are never overwritten; use a new dataset version/path to revise a frozen corpus. The CLI validates report shape and pass states, not the scientific quality or provenance of the evaluator itself.

## Not implemented

There is no trace ingestion pipeline, approved production corpus, training recipe, SFT/LoRA/QLoRA runner, model registry, shadow/canary deployment, quality threshold, or rollback switch yet. The current model evaluator is a small synthetic contract smoke suite and has not been run in the deferred consolidated verification. Do not treat a frozen manifest as evidence that a model is ready to deploy.

RAG remains the source for updateable facts and technical references. Fine-tuning is intended to improve stable response and tool-use behavior; it must not replace retrieval for current documentation or project-specific facts.
