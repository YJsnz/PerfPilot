# Runner metric protocols

This page describes program-output protocols consumed by PerfPilot's local Runner. A protocol defines how a value is parsed; it does not automatically prove that the target program's measurement is truthful or comparable.

## OS process I/O byte metrics

Select **进程读取字节** or **进程写入字节** as a minimizing primary metric to compare the direct command process's OS-reported transfer-counter delta across repeated runs. Windows uses process I/O transfer counters; Linux uses `/proc/<pid>/io` storage I/O byte fields. Each requested sample must expose the chosen counter or the run fails closed. These platform counters have different semantics, are not directly comparable across operating systems, do not necessarily equal physical disk traffic, and currently exclude child processes. For target-reported workload bytes, use the separate `PERFPILOT_IO` protocol below.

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

Runner validates record uniqueness, schema, numeric types, value ranges, and the derived rate. It cannot independently verify that the program counted completed work correctly, used the intended interval, performed equivalent work across versions, or reported an honest duration. Evidence therefore identifies the scope as `target_reported_workload_interval` and sets `independently_verified` to `false`. This throughput adapter is not a GPU device-throughput, I/O request-rate, request-latency percentile, or model-quality measurement.

## Generic request latency: `PERFPILOT_LATENCY` v1

Select **请求级 P95 延迟（程序报告）** as the primary metric, or add it as a Pareto secondary objective. Every invocation must print exactly one stdout line containing a JSON object with 1–10,000 request latency samples, in milliseconds, for a latency sample to be collected:

```text
PERFPILOT_LATENCY={"schema_version":1,"samples_ms":[1.2,2.4,3.1,4.8,6.2]}
```

The object must contain exactly `schema_version` and `samples_ms`. The schema version is integer `1`; each sample must be a finite, positive number (booleans are rejected). Repeated records, extra fields, malformed JSON, empty/oversized arrays, missing records, or invalid values fail a primary latency sample closed. If latency is only secondary, the primary measurement remains available, but the experiment cannot enter a Pareto frontier requiring latency.

For each program invocation, Runner sorts the samples and uses the nearest-rank method (`ceil(0.95 × N)`, one-based) to calculate P95, which becomes that invocation's optimization value. It also retains P50, P95, minimum, maximum, sample count, and scope as evidence. The optimization workbench compares the repeated per-invocation P95 values and displays the request count plus the median of each run's P50/P95 summaries. The valid latency record is removed from the normalized correctness fingerprint; the full normalized stdout hash remains available separately.

### Evidence boundary

The target program supplies the latency samples. Runner validates the record and summarizes it, but cannot independently verify request identity/equivalence, when timing starts and ends, or whether every completed request was included. Evidence identifies the scope as `target_reported_request_latency_samples` and sets `independently_verified` to `false`. This is not a service-level load generator or a proof of production tail latency; use a controlled workload and ensure baseline/candidate report the same request population.

## Generic I/O summary: `PERFPILOT_IO` v1

Any measured command may emit one I/O summary line. It can remain optional auxiliary evidence, be selected as a Pareto secondary objective, or be selected as the primary metric **I/O 请求吞吐（PERFPILOT_IO v1）**. As a primary metric, every formal baseline/candidate invocation must emit exactly one valid record; missing, duplicate, or invalid records fail that sample closed. When it is only auxiliary or secondary, missing data leaves the primary measurement available, but incomplete secondary samples prevent the experiment from entering a Pareto frontier requiring this metric.

```text
PERFPILOT_IO={"schema_version":1,"read_bytes":1048576,"write_bytes":4096,"requests":120,"elapsed_ms":250.0,"phase_ms":{"read":40.0,"transform":150.0,"write":25.0},"cache_state":"warm"}
```

The object must contain exactly `schema_version`, non-negative integer `read_bytes`, `write_bytes`, and `requests`, finite positive `elapsed_ms`, a `phase_ms` object with 1–16 phase names (`[a-z][a-z0-9_]{0,31}`) mapped to finite non-negative millisecond values, and `cache_state` equal to `cold`, `warm`, or `unknown`. Counts are limited to signed 64-bit values. Duplicate, malformed or invalid records are ignored as unavailable evidence and are not removed from the correctness fingerprint. A valid record is excluded from the stable correctness fingerprint; the full normalized stdout hash remains separately available.

Runner derives request/s and read/write bytes/s from the target-reported elapsed interval. It displays the median of each reported phase and cache labels in experiment history. Phase durations can overlap and are not required to sum to `elapsed_ms`.

### Evidence boundary

These values are self-reported by the target program. Runner validates shape and ranges, but cannot verify that bytes correspond to physical storage I/O, requests are equivalent between versions, phases are disjoint, or cache state is accurate. They are not a replacement for OS I/O counters or an external load generator.
