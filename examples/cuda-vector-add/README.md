# CUDA Vector Add

演示类别：**GPU / CUDA 端到端优化**。项目按批生成确定性输入，在 GPU 上执行向量加法，并逐元素检查结果。

## Requirements

- NVIDIA GPU and a working CUDA Toolkit (`nvcc`)
- A compatible C++ host compiler
- Optional: Compute Sanitizer and Nsight Compute for validation and profiling

## Build and run

```powershell
nvcc -O2 main.cu -o vector_add.exe
./vector_add.exe
./vector_add.exe --batches 1
```

默认处理 32 批，每批 1,048,576 个元素。可用 --batches 指定 1 至 256 批。程序在每批检查所有结果并累计确定性 JSON 校验值。PerfPilot 测量完整进程耗时，标准输出不包含时间。

本地参考候选将确定性输入生成与加法融合到 CUDA Kernel，减少主机数组和每批输入传输。该方案依赖示例的输入生成规则，适用于此演示的端到端目标。参考补丁位于 ../optimization-patches/cuda-vector-add.patch，原始代码保留为基线。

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
