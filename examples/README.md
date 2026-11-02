# PerfPilot 演示项目

这里准备了多类独立的小工程，可分别导入 PerfPilot 演示不同的性能分析路径。每个项目都提供固定输入、运行命令和正确性校验方式。

双击本目录中的 `启动演示.bat` 可启动 PerfPilot 并打开此演示目录。

| 场景 | 项目目录 | 主要演示内容 | 运行依赖 |
| --- | --- | --- | --- |
| CPU 算法 | `vision-sobel` | Python 热点分析、等价算法优化、输出哈希对照 | Python 3，无第三方包 |
| ONNX 视频视觉 | `vision_armor` | 视频目标/关键点检测、ONNX Runtime CUDA、FPS 对照与视觉预览 | NVIDIA GPU、Python 3、见项目 requirements.txt |
| GPU / CUDA | `cuda-vector-add` | CUDA Kernel、编译、GPU 执行、Sanitizer 正确性检查 | NVIDIA GPU、CUDA Toolkit、C++ Host Compiler |
| 数据管线 | `csv-pipeline` | 文件读取、解析、聚合、内存与 I/O 路径分析 | Python 3，无第三方包 |

## 演示建议

1. 逐个导入上表中的文件夹，每次建立一个新任务。
2. 先使用各项目 README 中的目标，让 Agent 扫描并确认入口与运行命令。
3. CPU 与数据管线项目可直接进行基线和候选对照；CUDA 项目先确认本机编译器、GPU 和 Sanitizer 状态。
4. 比较时保持项目的正确性校验开启。只把实际跑出的指标作为优化结果；CUDA 工具缺失时仍可演示静态分析，但不能把它说成 GPU 实测。

详细命令和可复制的演示目标见各项目 README。
