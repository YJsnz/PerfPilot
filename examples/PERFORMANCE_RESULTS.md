# PerfPilot 三类演示工程实测

测量日期：2026-11-02（Asia/Shanghai）
环境：Windows 11；Python 3.14.6；CUDA 12.0；NVIDIA GeForce RTX 4060 Laptop GPU。候选只在 `tmp/demo-eval` 隔离目录生成，没有改写三个示例项目的源文件。

## 汇总

| 类型 | 基线 | 候选 | 端到端变化 | 正确性 | 结论 |
| --- | ---: | ---: | ---: | --- | --- |
| Sobel CPU 算法 | 154.287 ms | 150.999 ms | **快 2.13%** | SHA-256 相同 | 算法内核有约 4.55% 改善，但进程启动占比较大，端到端收益较小；应视为小幅候选，不承诺统计显著 |
| CSV 数据管线（30,000 行） | 178.335 ms | 145.455 ms | **快 18.44%** | 摘要 SHA-256 相同 | 收益稳定，`csv.reader` 按固定列位置读取，避免为每行创建字段名字典 |
| CUDA Vector Add（1,048,576 项，重复 Kernel 100 次） | 126.276 ms | 128.197 ms | **慢 1.52%** | 输出相同；两版 Compute Sanitizer 均为 0 错误 | 256→512 threads/block 未带来收益；当前小型向量加法端到端时间主要还包含主机初始化、分配和传输，不能凭调 block size 宣称加速 |

## 采样与验证

- Sobel 与 CSV 端到端数据：每版 15 次，基线和候选交错执行，计时包含 Python 进程启动、读取、算法和输出写入。
- Sobel 函数级计时：60 组交错配对，`sobel_edges` 中位数从 46.710 ms 降至 44.585 ms（4.55%）；`edge_pixels=6484`，输出哈希保持 `72084bac62754e5bf2798b1b5eaac10df516d63dc7a8463ce41e71a95ea23d3e`。
- CSV 函数级计时：40 组交错配对，`summarize` 中位数从 69.401 ms 降至 37.958 ms（45.31%）；30,000 行和服务聚合结果不变，输出哈希保持 `0d4b55a61ff2f2997c38e5764a5f1b1b92f197d5f9437974658130336cb55fc3`。
- CUDA：两种配置都用相同输入、100 次 Kernel launch 和输出校验；输出为 `PASS`，checksum 为 `9694456564200736275`。两版均通过 `compute-sanitizer --tool memcheck`，错误数为 0。
- CUDA 端到端样本受首次 GPU 初始化影响，单次有明显冷启动离群值；比较时看中位数，不把首次启动差异当成 Kernel 加速。

## 候选变化

1. Sobel：将 `isqrt(gx² + gy²) >= threshold` 改为 `gx² + gy² >= threshold²`，并在循环外预计算平方阈值。阈值和梯度为非负整数时判定等价；边缘像素和输出哈希完全一致。
2. CSV：将 `csv.DictReader` 换为 `csv.reader`，按当前固定 CSV 列顺序读取。对这个有明确表头/列布局的项目有效；若列顺序需要兼容变更，应先校验表头或建立一次列索引映射。
3. CUDA：只调整 block size 256→512，未获得改善。下一轮应先用 CUDA Events / Nsight 分离 Kernel、拷贝和分配成本，再优化测得的主导部分。

这次是对演示项目采用 PerfPilot 相同的端到端计时和正确性门槛进行基线/候选对照；CUDA 另调用了本机 Sanitizer。候选没有自动应用到原始样例，也没有把静态推测记作实测结果。
