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

The evaluator checks a bounded JSON Schema subset for registered tool argument objects: object/array/string/boolean/integer/number/null types, required and additional-property rules, nested properties/items, enum/const, string and array sizes, and numeric bounds. The fixtures include a valid nested call and a call that must be rejected for wrong types, a false approval flag, and an injected field. The evaluator does not call a model, execute project code, or fetch public documents. It redacts common credential strings before writing actual values into the report. That filter does not remove arbitrary private source or personal data, so input traces must still be authorized and minimized. It checks normalized decision and policy fields, so it cannot score the semantic quality of free-form explanations by itself. Model replay/capture, automated case generation from real failures, comprehensive trace sanitization, CI enforcement and the first measured baseline are still pending.
