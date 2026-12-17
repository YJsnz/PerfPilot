# Sobel 基线测量记录

此处保留历史测量。2026-12-17 修复了仓库中的 PGM 输入文件，当前结果见
examples/PERFORMANCE_RESULTS.md。旧校验值不适用于重建后的输入。

- 测量日期：2026-10-29（Asia/Shanghai）
- 环境：Windows 10.0.26200；Python 3.14.6；无第三方依赖
- 入口：`python main.py samples/checkerboard.pgm --output artifacts/edges.pgm`
- 指标：`total_runtime_ms`，端到端包含 Python 进程启动、PGM 读取、算法和输出写入
- 正确性门槛：输出 JSON 中的 `output_sha256` 保持一致
- 工程：Sobel 3×3，256×256 PGM

## 输出正确性

```json
{"edge_pixels": 6484, "output_sha256": "72084bac62754e5bf2798b1b5eaac10df516d63dc7a8463ce41e71a95ea23d3e"}
```

PerfPilot Runner 基线的 5 次 stdout 指纹均为 `3b59ba0cb99f4ab92294990fecd1a6896764e80e68ed9fbe1a66f2017ec88709`；候选的 5 次指纹也全部相同，正确性状态均为 PASS。该指纹覆盖程序 JSON 输出，其中包含上面的文件 SHA-256。

## 端到端墙钟采样

| 组别 | 5 次样本 (ms) | 最小值 (ms) | 中位数 (ms) | P95 (ms) |
|---|---|---:|---:|---:|
| 基线 | 152.194, 151.086, 153.028, 151.260, 159.365 | 151.086 | 152.194 | 159.365 |
| 候选 | 149.099, 153.166, 149.473, 150.733, 149.700 | 149.099 | 149.700 | 153.166 |

PerfPilot 记录的基线实验 ID：`cc6fe98c-e318-47f7-a6be-531f0410e09f`；候选实验 ID：`e222b122-e5a2-4b49-886c-3a33117ed1f2`。两组使用相同代码和命令，约 1.64% 的中位数差异属于这次样本的运行波动，不能作为优化收益。

## cProfile 函数热点

按 `tottime` 排序采集；下表来自单独的一次 cProfile 运行。总的被 profile 函数自耗时为 0.0976723 s。

| 函数 | ncalls | tottime (s) | 占 profile 自耗时 |
|---|---:|---:|---:|
| `sobel_edges` | 1 | 0.0488957 | 50.06% |
| `read_pgm` | 1 | 0.0001835 | 0.19% |
| `write_pgm` | 1 | 0.0000238 | 0.02% |
| `<built-in method math.isqrt>` | 64,516 | 0.0045132 | 4.62% |

该 cProfile 报告在 Python 进程内开始计时，不包含操作系统创建解释器进程的时间；`tottime` 也受 profiler 插桩影响，不能与未插桩的端到端墙钟样本直接相减。当前证据支持 `sobel_edges` 是进程内首要热点；是否值得改写，仍需在保持输出哈希一致的前提下实测候选版本。
