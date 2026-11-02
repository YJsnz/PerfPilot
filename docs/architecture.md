# PerfPilot MVP Architecture

## Boundaries

- **Web console**: task setup, module navigation, searchable SkillHub, human review of candidate diffs, explicit approval, and evidence display. Local execution requests go through the API approval gate.
- **API / task state machine**: validates requests, persists task state/events, selects skills through a deterministic planner, and coordinates DeepSeek requirement dialogue, patch proposals, and GPU migration advice.
- **Skill registry**: declarative metadata, prerequisites, required tool IDs and permissions.
- **Tool registry**: callable implementations with typed input/output contracts. No model-provided shell strings.
- **Runner**: local environment capability probe and controlled Python/native baseline/candidate execution.
- **Verifier**: policy gates are deterministic and independent of model output.

The plugin-oriented boundaries take inspiration from DeepSeek Harness (DSH), without depending on its developer-preview internals. The first planner is deterministic; model providers can later implement the `Planner` contract.

## Initial flow

`project snapshot -> project analysis -> DeepSeek requirement dialogue -> environment probe -> RunConfig -> optional build/test preflight -> DeepSeek diff proposal -> diff review -> explicit patch approval -> isolated candidate copy -> explicit execution approval -> baseline/candidate runs -> correctness comparison -> CPU/GPU/CUDA evidence -> evidence-driven next-step plan -> Markdown report`

Import copies regular files to a local snapshot, excluding symlinks, secret-like files, generated folders, and projects above the configured size/file limits. DeepSeek can propose a bounded unified diff; the API validates that it only changes existing text files inside the imported snapshot. The user reviews and explicitly approves it before it is applied to a separate `.perfpilot/candidates/<task-id>` copy. The original snapshot is never edited. Every measured run gets a fresh copy of the selected baseline or candidate root. The Runner accepts validated argv arrays for Python scripts, PATH executables, and project-relative native binaries. It uses `shell=False`, caps output, and enforces per-run timeouts. Optional build/test commands run in the same disposable copy as their corresponding measured sample. Running project code requires a separate explicit approval. This working-directory isolation is not an OS sandbox: approved code runs with the user's account permissions and can use the network. No dependency installation is enabled.

The manifest accepts baseline and candidate argv arrays plus optional build/test commands. Build/test commands execute in fresh disposable snapshots during preflight and again before each measured sample; the benchmark timer covers the selected target command. The comparison reports repeated wall time and exact normalized stdout fingerprints. cProfile collection runs in a temporary copy and is available for Python commands; GPU migration advice is model-generated from measured CPU hotspots and project context, not a measured GPU speedup. CUDA Lab can compile one primary `.cu` translation unit with up to 32 additional `.cu` files, then invoke Compute Sanitizer memcheck, racecheck, initcheck, or synccheck in a temporary copy. Nsight Compute runs against that compiled executable and persists the raw output; its hardware-counter collection requires the Windows account's NVIDIA GPU Performance Counter permission. Nsight Systems captures the configured baseline command in a disposable project snapshot and persists a downloadable `.nsys-rep` report. Evidence-driven Agent plans summarize measured results, cite evidence references, and select only registered next-step actions; they never return shell commands or bypass approval gates. Missing tools or driver permissions are reported explicitly, and no profiler artifacts are synthesized. Results do not claim statistical significance and should be followed by target-workload measurements.

## State and contracts

SQLite stores projects, tasks, patch proposals, run configurations, experiment results, CPU profiles, GPU assessments, CUDA sanitizer outcomes, Nsight Compute and Nsight Systems results, Agent plans, and append-only task events. API responses use JSON. Current states cover requirement review, plan review, execution, final review, and failure. Patch proposal generation and applying a candidate copy are separate operations; rollback discards that isolated copy. Patch approval and execution approval remain separate gates. Markdown reports include only persisted observations and list missing evidence explicitly.
