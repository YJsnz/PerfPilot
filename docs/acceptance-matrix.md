# PerfPilot V0.1 acceptance matrix

This matrix records the implemented user-facing flow and the environment limits that affect acceptance. Tool availability is detected at runtime; unavailable profilers are shown as unavailable rather than simulated.

| Requirement | V0.1 behavior | Acceptance evidence |
|---|---|---|
| F-01 Project import and scan | Import a local directory or ZIP into a local snapshot; exclude common generated directories, secret-like files and links; scan Python/C/C++/CUDA sources and read supported project text before requirement chat. Detect Python scripts and native `main` entrypoints. | Project appears in the explorer; task creation returns a project analysis summary and entrypoint candidates. |
| F-02 Requirement intake | Chat with the configured DeepSeek model and persist a versioned `OptimizationSpec` covering metric intent, objective direction, constraints, correctness policy, requested execution target, workload context and experiment budget. Legacy task records are normalized on read; show an editable confirmation card and block build until the user confirms it. Confirmed goal/direction/correctness/sample budget seed RunConfig; ONNX video candidates use the selected CPU/CUDA device. Other projects retain inferred commands for review. Non-runtime metrics currently read a numeric final stdout line but remain inconclusive until a semantic adapter verifies the metric; resource and accuracy bounds are stored but not enforced yet. | `/api/requirements/parse` returns schema version 1; goal confirmation endpoint validates and persists choices; progress checklist and `/start-build` readiness gate. Consolidated end-to-end verification is pending. |
| F-12 Evidence provenance | Persist structured evidence records with source, type, status, timestamp, environment and tool version. Current producers include project scan, rule-inferred goal, user confirmation and Runner measurement; measurements also retain redacted argv, samples, fingerprints and correctness. Query through the task evidence endpoint and show a summary in the report. | Additive SQLite table, `/api/tasks/{id}/evidence`, report provenance table. Consolidated end-to-end verification is pending. |
| F-13 SQLite migration | Track schema upgrades with a migration ledger and SQLite `user_version`; add evidence storage without rebuilding legacy task/project tables. | Migration v1 creates the evidence table/index with `IF NOT EXISTS`; legacy-database upgrade verification is pending. |
| F-14 Project profile | Return a versioned source-derived profile for languages, entrypoints, framework signals, build manifests, dependencies, model/media assets and GPU signals; attach a separate host tool/device capability snapshot; display a compact summary and provide it to the Agent. | Task analysis response includes `analysis_summary.project_profile`; host tool status is tagged `host_probe_not_project_execution`. Consolidated verification is pending. |
| F-15 Diagnostic hypotheses | Classify common project shapes and generate evidence-backed hypotheses with confidence, validation, prerequisites, falsifiers, qualitative benefits, cost and risks. Distinguish selected route from measured backend. | `analysis_summary.diagnostics`, persisted `project_diagnostic` inferred evidence, expandable trial-panel explanation. Classification quality and consolidated verification are pending. |
| F-16 Metric contracts | Describe each requested objective with unit, direction, source, adapter and validity semantics. Wall-clock duration is measured by the Runner; stdout numeric values are retained but marked inconclusive until their metric meaning can be verified, and cannot drive automatic candidate ranking. Saving RunConfig restores the contract from the confirmed task spec and rejects mismatched adapters. | Experiment records and evidence include `metric_status`, `metric_contract`, unit and source. Full adapter coverage for startup/throughput/memory/GPU/I/O/model quality remains pending; consolidated verification is pending. |
| F-17 Repeated-sample spread | Summarize valid repeated samples with mean, minimum, maximum, population standard deviation and coefficient of variation, alongside median/P95. Clearly omit CV when it is undefined and do not present the spread summary as a significance test. | Experiment JSON, evidence records, workbench raw records and Markdown report show sample spread; consolidated verification is pending. |
| F-18 Tool capability declarations | Publish each registered tool's supported languages, input types and bounds, command types, platforms, permissions, timeout, side effects, availability and actionable unavailable reason. Keep the bool availability map for backward compatibility and refresh it after provider settings change. | `/api/environment`, project host profile and SkillHub catalog return `tool_capabilities`; actual schema-validated invocation and resource budgets remain pending. |
| F-19 Structured Nsight Compute metrics | Parse real Nsight Compute raw CSV metric rows into Kernel/name/value/unit/source records with measured, inconclusive or unavailable status; retain the original tool output. | CUDA Lab, task evidence and Markdown report show parsed metric rows; endpoint-to-endpoint GPU comparisons, memory/transfer/throughput adapters and consolidated verification remain pending. |
| F-20 Process resource metrics | On Windows/Linux, sample the directly launched process's CPU time and resident working set. Use sampled peak RSS as a primary objective or retain CPU/RSS as secondary experiment metrics; distinguish unsupported/failed collection. | RunConfig supports `peak_memory_mb`; experiment/evidence/report store CPU and sampled RSS values with units/status. Sampling can miss short peaks and does not yet aggregate child processes; consolidated verification is pending. |
| F-21 Process I/O byte metrics | On Windows/Linux, record direct-process read/write byte counters as secondary measurements, with OS-specific counter semantics and unavailable status. Do not imply these are request counts or comparable physical I/O across operating systems. | Experiment/evidence/report store read/write byte samples, median, units, counter kind, and collection status. Windows process transfer counters and Linux `/proc/<pid>/io` storage counters are intentionally labeled separately; phase/request/cache metrics and process-tree aggregation remain pending. |
| F-03 Run manifest | Edit baseline/candidate argv arrays for Python scripts, PATH executables or project-relative native binaries; optionally define build/test argv arrays, timeout, warmups and measurement count. Commands run without a shell. Build/test steps run in disposable snapshots before preflight and each measured sample so generated binaries exist in the same clean copy. | Saved run config; preflight and per-sample build output; path validation errors shown before execution. |
| F-04 Environment and baseline | Detect OS, Python, CUDA compiler, GPU/driver and installed profilers; benchmark from clean snapshots and compare median/P95 and output fingerprints. | Environment view and experiment records. |
| F-05 CPU hotspots | Run Python cProfile against the configured baseline entrypoint in a temporary copy; retain the top function hotspots. | CPU Studio table and report section. |
| F-06 GPU migration assessment | Send CPU hotspots and selected project text to DeepSeek for a GPU suitability recommendation; label it as analysis, not a measured speedup. | GPU Studio route, recommendation, risks and evidence. |
| F-07 CUDA debug/profile | Compile a selected `.cu` entrypoint and up to 32 additional `.cu` translation units with nvcc; run Compute Sanitizer memcheck/racecheck/initcheck/synccheck or Nsight Compute basic metrics on the isolated executable. Nsight Compute reports a distinct permission-required result if Windows GPU performance counters are denied. | Real two-file CUDA fixture passed memcheck. NCU route reached the installed profiler; this Windows account currently lacks GPU counter permission. |
| F-07b Nsight Systems timeline | Capture the configured baseline command in an isolated project copy using CUDA/NVTX/WDDM traces; persist task metadata and provide a `.nsys-rep` download. | Real CUDA fixture produced a 3.4 MB report and the artifact endpoint returned the full file. |
| F-07c Agent experiment loop | Persist a bounded next-step plan from project/task configuration, benchmark/profiler evidence and tool availability; each plan cites evidence and uses a registered action ID. | Local evidence router returned a persisted plan and report section in the isolated end-to-end flow. |
| F-08 SkillHub | Search the local skill registry, inspect required tools and open the matching workflow; supported workflows launch their real action when prerequisites and approval are present. | SkillHub search, availability badges and workflow actions. |
| F-09 Experiments and rollback | Keep candidate patch isolated; require approval to apply it; compare baseline/candidate; discard the candidate workspace on explicit rollback. | Patch review, experiment history, rollback event. |
| F-10 Observable workbench | Agent requirement conversation, completeness progress, module navigation, task events and tool availability are visible. | Chat-to-workbench transition and module pages. |
| F-11 Approval and report | Require explicit execution approval before project commands, explicit approval before patch apply, and explicit confirmation before rollback; export Markdown report with available evidence and limitations. | Approval gates and task report download. |

## Current environment limits

- CUDA 12.0, MSVC 14.38.33130, an NVIDIA RTX 4060 Laptop GPU, and Compute Sanitizer are present. Build Tools' `vcvarsall.bat` and `vcvars64.bat` resolve to the real Visual Studio Community scripts, and NVIDIA's debugger interface is enabled; the standalone CUDA compile and memcheck fixture now pass.
- Nsight Compute 2026.3.1 and Nsight Systems CLI 2026.3.1 are installed. Nsight Systems capture and `.nsys-rep` download passed against a real CUDA fixture. Nsight Compute compiled and ran the fixture, but the driver returned `ERR_NVGPUCTRPERM`; enable GPU performance-counter access in NVIDIA App → System → Advanced → Developer → Manage GPU Performance Counters (or run PerfPilot as administrator) to complete metric collection.
- The runner uses disposable working copies, not an operating-system security sandbox. Project commands run with the current user's local permissions after approval.
- ZIP imports are capped at 50 MiB compressed and 250 MiB expanded.

## Unified verification · 2026-10-27

- Python API syntax check and TypeScript/Vite production build: passed.
- Isolated API flow: local project and ZIP import, unsafe ZIP path rejection, secret-file exclusion, task/conversation restore, run-config validation, build/test preflight, baseline/candidate output comparison, CPU hotspots, experiment history, report generation, and approval/rollback gates: passed.
- DeepSeek settings connection and GPU migration assessment against a disposable sample project: passed; the recommendation was returned with evidence and risks.
- CUDA fixture: nvcc and Compute Sanitizer were detected, and the runner correctly located the installed Visual Studio host toolchain. Compilation stopped with `HOST_COMPILER_UNSUPPORTED`: CUDA 12.0 rejects the only installed MSVC 14.44 toolset. No memcheck result was claimed.

## CUDA environment repair · 2026-10-28

- Installed MSVC 14.38.33130 (compiler 19.38.33145) in the VS 2022 Build Tools instance and made its environment scripts discoverable by NVCC through links to the existing Community scripts.
- Enabled NVIDIA's `GPUDebugger\EnableInterface` registry setting using the CUDA 12.0 `EnableDebuggerInterface.bat` script.
- Verified the app's normal `nvcc` invocation (without a synthetic project fixture in the database) compiled and ran a CUDA vector-add sample; Compute Sanitizer memcheck returned exit code 0 with 0 errors.
- Restarted the API and web UI. `/api/environment` reports CUDA 12.0, MSVC 14.38.33130, the RTX 4060 Laptop GPU, and `cuda_sanitize: true`.

## Native benchmark runner · 2026-10-28

- Project analysis now detects C/C++ and CUDA `main` entrypoints alongside Python scripts.
- Baseline, candidate, build, and test steps accept JSON argv arrays and execute without a shell. Native executables must resolve inside the isolated project copy or come from PATH; project-relative paths are checked against traversal.
- Build and test steps run during preflight and again inside each clean measurement copy so generated binaries exist for that sample. CPU Studio remains Python-only and disables cProfile for native commands.
- Verified with a real MSVC C++ fixture: native entrypoint detection, isolated build preflight, baseline and candidate measurements, matching output fingerprints (`PASS`), and traversal rejection. TypeScript/Vite production build and Python syntax check passed.

## CUDA Sanitizer coverage · 2026-10-28

- CUDA Lab now offers memcheck, racecheck, initcheck, and synccheck. Each mode recompiles the selected standalone `.cu` file in a disposable snapshot, preserves compiler and sanitizer output, and records the selected tool in the task report.
- All four modes compiled and passed on a small CUDA kernel using the local CUDA 12.0 / Compute Sanitizer installation and RTX 4060 Laptop GPU.
- Nsight Compute was not installed at the time these four sanitizer modes were verified; no kernel profile was claimed in that verification.

## Nsight Compute route · 2026-10-28

- Added an approval-gated `/cuda/profile` route that builds the selected standalone CUDA source in a disposable snapshot, invokes `ncu --set basic --csv --page raw`, supports an optional kernel-name regex, stores the real profile output, and includes it in the report.
- The route checks `ncu` availability before compilation. Nsight Compute 2026.3.1 is now installed and the API reports the capability available; an end-to-end profile capture from the app is still pending.

## Profiling and Agent loop · 2026-10-29

- Added multi-file `.cu` compilation shared by Compute Sanitizer and Nsight Compute, with path and source-count validation.
- Added approval-gated Nsight Systems capture over the configured baseline command, persisted report metadata, downloadable `.nsys-rep`, and report inclusion. Windows uses CUDA/NVTX/WDDM trace domains supported by its CLI.
- Added persistent evidence-based Agent next-step planning with a local fallback, evidence references, action allowlist, and approval gates.
- Isolated integration flow passed: approval gate, two-file CUDA memcheck, Nsight Systems capture, report download, Agent plan persistence, and report sections. Nsight Compute correctly reported `PERMISSION_REQUIRED` for `ERR_NVGPUCTRPERM`; actual hardware-counter metrics remain blocked by the Windows GPU counter permission.
- Python syntax check and Vite production build passed after these additions.
