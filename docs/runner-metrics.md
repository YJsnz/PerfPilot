# Runner metric protocols

This page describes program-output protocols consumed by PerfPilot's local Runner. A protocol defines how a value is parsed; it does not automatically prove that the target program's measurement is truthful or comparable.

## Generic throughput: `PERFPILOT_THROUGHPUT` v1

Select **通用吞吐量（items/s）** as the primary metric, or add it as a Pareto secondary objective in the optimization workbench. Each baseline and candidate invocation must print exactly one record to standard output for the measurement to count as a throughput sample:

```text
PERFPILOT_THROUGHPUT={"schema_version":1,"items":1200,"elapsed_ms":250.0}
```

Fields:

| Field | Type | Requirement |
| --- | --- | --- |
| `schema_version` | integer | Must equal `1` (a boolean is not accepted as an integer). |
| `items` | integer | Positive completed work units counted for this record. |
| `elapsed_ms` | number | Finite, positive elapsed milliseconds for those same work units. |

The record must be a single line beginning at column zero. Extra JSON keys, repeated records, malformed JSON, non-positive values, and missing records invalidate the throughput sample. If throughput is the primary objective, the whole run fails closed; if it is only secondary, the primary measurement remains available, but that experiment cannot enter a Pareto frontier that requires throughput. The Runner derives `items_per_second = items * 1000 / elapsed_ms` and compares repeated-run samples using the configured objective direction. Throughput should normally use **maximize**.

### Example (Python)

```python
import json
import time

started = time.perf_counter()
items = process_workload()
elapsed_ms = (time.perf_counter() - started) * 1000
print("PERFPILOT_THROUGHPUT=" + json.dumps({
    "schema_version": 1,
    "items": items,
    "elapsed_ms": elapsed_ms,
}, separators=(",", ":")))
```

Measure the same workload interval and count the same kind of completed work in baseline and candidate versions. Keep unrelated logging on other lines. The output record is removed from the normalized correctness fingerprint only after it passes validation; the full normalized stdout hash remains recorded separately.

### Evidence boundary

Runner validates record uniqueness, schema, numeric types, value ranges, and the derived rate. It cannot independently verify that the program counted completed work correctly, used the intended interval, performed equivalent work across versions, or reported an honest duration. Evidence therefore identifies the scope as `target_reported_workload_interval` and sets `independently_verified` to `false`. This generic adapter is not a GPU device-throughput, I/O request-rate, latency percentile, or model-quality measurement.
