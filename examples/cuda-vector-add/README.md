# CUDA Vector Add

演示类别：**GPU / CUDA Kernel 优化**。项目只包含一个独立 CUDA 源文件，适合展示 CUDA 源码读取、设备环境识别、Kernel 检查与 Sanitizer 工作流。

## Requirements

- NVIDIA GPU and a working CUDA Toolkit (`nvcc`)
- A compatible C++ host compiler
- Optional: Compute Sanitizer and Nsight Compute for validation and profiling

## Build and run

```powershell
nvcc -O2 main.cu -o vector_add.exe
./vector_add.exe
```

The program performs a CPU reference calculation, runs the CUDA kernel, checks every result, and prints a deterministic JSON checksum. Runtime is measured by PerfPilot around the complete process; the program intentionally does not print unstable timing values.

PerfPilot run configuration:

```json
["vector_add.exe"]
```

Build command:

```json
["nvcc", "-O2", "main.cu", "-o", "vector_add.exe"]
```

## PerfPilot demo prompt

> 先确认此工程确实在 GPU 上运行，再分析 vector-add Kernel 的线程映射和访存。尝试一个有源码依据的 CUDA 优化候选；每个候选都需先通过正确性检查，再比较端到端耗时。不要把理论吞吐当成实测结果。

If CUDA is unavailable, use the source for static analysis only. Do not claim a GPU performance measurement.
