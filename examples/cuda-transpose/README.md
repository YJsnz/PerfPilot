# CUDA 矩阵转置优化示例

本示例将行主序矩阵转置到 GPU 输出缓冲区。默认使用朴素 Kernel，相邻线程读取连续地址，写入地址相隔一行。`transpose_tiled.h` 提供使用共享内存分块的参考实现，将读写都组织为连续访问，并用 33 列填充减少共享内存 bank conflict。两种实现使用相同输入，逐元素校验全部输出。

## 在 PerfPilot 中演示

1. 导入整个 `examples/cuda-transpose` 文件夹，选择「CUDA 专项优化台」，主源文件选择 `main.cu`。
2. 确认 NVIDIA GPU、NVCC 和兼容的 C++ 主机编译器可用。CUDA 检查与性能分析分别需要 Compute Sanitizer 和 Nsight 工具。Windows 可使用已安装的兼容 Visual Studio 工具集。
3. 在任务中选择 GPU / CUDA 路线，目标使用端到端耗时最小化，正确性选择标准输出与基线一致。程序会验证每个元素并输出稳定的校验摘要。
4. 构建命令填写 `["nvcc","-O2","main.cu","-o","transpose.exe"]`。基线和候选运行命令均填写 `["transpose.exe"]`。使用相同的预热和采样配置，建议预热 1 次、测量 5 次。
5. 批准本机执行后启动自动优化。可以输入目标「分析转置 Kernel 的全局写入，尝试共享内存分块，保持完整输出一致，比较端到端耗时」。参考实现已放在头文件中，候选可以修改 `main.cu` 中 `TRANSPOSE_TILED` 的默认值来启用，也可以提出其他可验证实现。
6. 在实验记录中核对正确性、端到端中位数、文件差异及 CUDA 检查结果。自动生成的候选及收益取决于模型、设备和实验条件。

## 手动复现参考版本

在具备 NVCC 和主机编译器的终端中运行

```powershell
nvcc -O2 main.cu -o naive.exe
nvcc -O2 -DTRANSPOSE_TILED=1 main.cu -o tiled.exe
./naive.exe --timing
./tiled.exe --timing
```

Linux 可去掉 `.exe`。`--timing` 将 CUDA Event 区间毫秒数写到标准错误，标准输出仍为稳定的校验结果。区间包含重复启动及可能的设备空闲时间，排除初始化、传输和 CPU 校验。PerfPilot 的默认墙钟指标包含这些成本。可用 `--rows 37 --cols 65 --repeats 2` 检查非整块尺寸。尺寸和重复次数必须在程序提示的范围内。

## 本机参考测量

2026-12-17，Windows、RTX 4060 Laptop GPU、CUDA Toolkit 12.0，NVCC `-O2`。默认 4096 × 4096，预热一次、每次重复 1000 次转置。两版交错运行各 5 次，全部输出 `PASS` 且 checksum 一致。此处比较手动启用的参考版本，尚未验证模型自动生成候选的成功率。

| 指标 | 朴素版本 | 分块版本 | 变化 |
| --- | ---: | ---: | --- |
| 进程墙钟中位数 | 1561.868 ms | 1016.349 ms | 耗时下降 34.93% |
| CUDA Event 区间中位数 | 1172.815 ms | 611.463 ms | 耗时下降 47.86%，约 1.92 倍加速 |

上述墙钟数据来自带 `--timing` 的进程测量。两版另以 37 × 65、重复 2 次运行 Compute Sanitizer memcheck，均返回 0 错误且校验摘要一致。

结果受设备、驱动、负载与电源模式影响。小尺寸、低重复次数或传输占比较高时，端到端收益可能缩小。源码中默认仍为朴素版本，便于创建候选实验。
