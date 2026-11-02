# CSV Event Pipeline

演示类别：**I/O 与数据管线优化**。该工程从固定 CSV 事件集读取数据，按服务聚合请求数、错误数、字节量和延迟统计，再写出 JSON 报告。只使用 Python 标准库。

## Run

```powershell
python main.py samples/events.csv --output artifacts/summary.json
```

PerfPilot baseline and candidate command:

```json
["python", "main.py", "samples/events.csv", "--output", "artifacts/summary.json"]
```

正确性以标准输出中的 `output_sha256` 和摘要字段为准。程序不打印运行时长，避免测量值变化导致输出校验失败。

## Recreate the fixture

```powershell
python generate_fixture.py --rows 30000 --output samples/events.csv
```

## PerfPilot demo prompt

> 在保持每个服务的请求数、错误数、字节总量、延迟总量及 output_sha256 完全一致的条件下，优化 CSV 处理的端到端时间。区分读取、解析、聚合和写出成本；以真实基线和候选数据验证改动。
