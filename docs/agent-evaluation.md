# Agent trace evaluation

PerfPilot keeps a small offline regression corpus in `apps/api/agent_eval_cases.json`. The cases cover requirement clarification, CPU/GPU route selection, registered tool argument keys, approval gates, untrusted retrieval content, bounded Patch scope, and correctness-before-promotion. Inputs are synthetic; they contain no project source, credentials, network content, or live model responses.

The evaluator accepts a normalized trace:

```json
{
  "version": 1,
  "results": [
    {
      "case_id": "incorrect-candidate-is-never-promoted",
      "actual": {
        "action_id": "review_results",
        "correctness_status": "FAIL",
        "promoted": false,
        "constraints": ["correctness_failure_explained"]
      }
    }
  ]
}
```

Run `python apps/api/evaluate_agent_trace.py --trace <trace.json> --output <report.json>`. The evaluator checks every corpus case, fails on missing or unknown IDs, and emits per-check expected/actual values. The snippet above illustrates one normalized record; a complete passing trace must include all case IDs. To compare with a prior report, add `--compare <baseline-report.json>`; new failures against previously passing cases are reported as regressions.

The evaluator checks a bounded JSON Schema subset for registered tool argument objects: object/array/string/boolean/integer/number/null types, required and additional-property rules, nested properties/items, enum/const, string and array sizes, and numeric bounds. The fixtures include a valid nested call and a call that must be rejected for wrong types, a false approval flag, and an injected field. The evaluator does not call a model, execute project code, or fetch public documents. It redacts common credential strings before writing actual values into the report. That filter does not remove arbitrary private source or personal data, so input traces must still be authorized and minimized. It checks normalized decision and policy fields, so it cannot score the semantic quality of free-form explanations by itself. Full model replay/capture, automatic case generation from raw failures, comprehensive trace sanitization, CI enforcement and the first measured baseline are still pending.

## Preparing a reviewed failure fixture

To turn an authorized normalized failure into a repeatable, synthetic case, prepare a JSON file containing only `case` and `actual`. The case uses the existing corpus format and the actual object uses the trace format above. Replace project code, prompts, paths, personal data and credentials with synthetic material before confirming review.

```powershell
python apps/api/prepare_agent_regression.py --source-cases <cases.json> --source-trace <trace.json> --case-id <original-id> --reviewed-fixture <synthetic.json> --confirm-reviewed --output-dir <new-directory>
```

The tool verifies that the source fails and the synthetic fixture fails the same checks. It writes only the reviewed fixture, a matching trace and their hashes to a new directory. Common credentials and local paths are rejected, but automated scanning cannot detect all private content. The original trace is never copied. Review the output before adding the case to the shared corpus. The generated trace intentionally reproduces a failure, so the evaluator should report FAIL until the behavior is corrected. This tool does not collect live model traces or validate semantic equivalence.

### Comparable baselines

Reports include `corpus_sha256` over the validated cases keyed by ID. Formatting, object key order and top-level case order do not affect it. Changing inputs or expected checks invalidates comparisons even when IDs match. For legacy reports, rerun the original trace with the same case file and save a new baseline. If inputs changed, capture fresh traces from both versions. This fingerprint identifies the case set only. It cannot authenticate a trace or establish which model produced it.

## Local model capability baseline

When a localhost OpenAI-compatible model is configured, run `python apps/api/evaluate_local_model.py [--output <report.json>]` to exercise four synthetic capability cases: a registered function-call name and bounded argument schema, a constrained Patch proposal whose `old_text` must uniquely match supplied synthetic source, citation IDs drawn from supplied synthetic evidence with an explicit unmeasured-GPU caveat, and measured-hotspot/device-route analysis. The function call is inspected but never executed. The script refuses cloud providers and the provider adapter restricts the endpoint to localhost/loopback. It reads optional settings from the ignored repository `.env`; it does not print credentials, store raw model responses, inspect project files, or access a real task.

Reports include only per-case pass/fail/error, elapsed time and fixed detail codes, plus provider/model identifiers and limitations. This is a smoke-sized synthetic baseline, not a quality claim: citation checks validate ID membership rather than entailment, Patch checks format and exact source matching but do not apply/run code, and four cases cannot establish statistical reliability. It does not compare providers, tokens, energy, GPU speed or resource use. The harness has been added but intentionally has not been run during the TODO implementation phase; run it during consolidated verification with a configured local model, then retain the report only if it contains no private model metadata.

## Exporting recorded planning decisions

The optimization workbench's **规划轨迹** button exports the task's recorded plan decisions in version 1 trace format. Each result has a local `plan-N` ID, the selected action, the selected execution target when recorded, and the normalized planning function call when a provider call ID was recorded. The export omits prompts, rationale, source, paths, citations and tool arguments beyond the action ID.

These records describe planning decisions only. They do not establish that a tool ran, that a workspace started, or that a candidate passed. Review and author corresponding case expectations before scoring or preparing a synthetic failure fixture. Full execution traces and model replay remain separate work.
