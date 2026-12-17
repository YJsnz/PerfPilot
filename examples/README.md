# PerfPilot 演示项目

这里准备了 CPU 算法、数据管线、CUDA Kernel 和 ONNX 视频推理示例，可分别导入 PerfPilot 演示不同的诊断与实验路径。表中列出项目入口和准备条件；每个示例的可运行状态取决于本机依赖、GPU 工具以及许可允许使用的素材。

双击本目录中的 `启动演示.bat` 可启动 PerfPilot 并打开此演示目录。

| 场景 | 项目目录 | 主要演示内容 | 运行依赖 |
| --- | --- | --- | --- |
| CPU 算法 | `vision-sobel` | Python 热点分析、等价算法优化、输出哈希对照 | Python 3，无第三方包 |
| ONNX 视频视觉 | `vision_armor` | 视频目标/关键点检测、ONNX Runtime CUDA、FPS 对照与视觉预览 | NVIDIA GPU、Python 3、见项目 requirements.txt |
| GPU / CUDA | `cuda-vector-add` | CUDA Kernel、编译、GPU 执行、Sanitizer 正确性检查 | NVIDIA GPU、CUDA Toolkit、C++ Host Compiler |
| GPU / CUDA 访存优化 | `cuda-transpose` | 矩阵转置、共享内存分块、端到端性能对照 | NVIDIA GPU、CUDA Toolkit、C++ Host Compiler |
| 数据管线 | `csv-pipeline` | 文件读取、解析、聚合、内存与 I/O 路径分析 | Python 3，无第三方包 |

### 运行准备与证据范围

- `vision-sobel`、`csv-pipeline` 自带小型确定性输入；`cuda-vector-add` 在程序中生成确定性数据，但必须有可用 CUDA 编译器与 GPU。
- `vision_armor` 的 `model/*.onnx` 和 `media/test.mp4` 不随仓库分发。使用者需自行提供有权使用的模型与视频；未加入素材前无法运行其 CPU/GPU 视频基准或预览。依赖安装方式、CUDA Execution Provider 和 CPU/GPU 检查见项目 README。
- 示例目标说明是演示起点，不是现成的项目级优化结论。只有本机实际运行、正确性门槛通过并满足可比条件的 Runner 数据，才能用于声称某个候选有提升。文档中的单次环境结果仅作示例，不能推广到其他机器或输入。
- CUDA/Nsight、GPU 运行时或模型素材缺失时，可以检查源码或配置；应把相关测量状态标为不可用，不能把 CPU 回退或静态推断说成 GPU 实测。

## 演示建议

1. 逐个导入上表中的文件夹，每次建立一个新任务。
2. 先使用各项目 README 中的目标，让 Agent 扫描并确认入口与运行命令。
3. Sobel 和 CSV 项目可用仓库内输入进行基线与候选对照；CUDA 项目先确认本机编译器、GPU 和 Sanitizer；视觉项目先放入许可允许的模型与视频，再确认 ONNX Runtime CUDA Provider。
4. 比较时保持项目的正确性校验开启。只把实际跑出的指标作为优化结果；CUDA 工具缺失时仍可演示静态分析，但不能把它说成 GPU 实测。

详细命令和可复制的演示目标见各项目 README。
