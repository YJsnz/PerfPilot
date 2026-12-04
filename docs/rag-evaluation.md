# RAG 评测

`apps/api/rag_eval_cases.json` 包含四个合成项目的本地来源召回、无命中和依赖版本线索案例。检索评测只访问已导入项目的本地索引，不执行公网搜索，也不会调用模型。

运行检索与版本线索评测：

```powershell
py -3 apps/api/evaluate_rag.py --project-id <项目 ID> --suite vision-sobel
```

可选地把 Agent 回复和本轮实际检索来源整理为匿名化 JSON，检查引用序号、项目路径与行号、网页 URL，以及没有任何来源时的拒答信号：

```json
{
  "version": 1,
  "responses": [
    {
      "case_id": "project-citation-has-path-and-lines",
      "response_text": "热点函数见项目源码。[来源 1]",
      "sources": [
        {"source_kind": "project_file", "path": "src/main.py", "line_start": 12, "line_end": 28}
      ]
    },
    {
      "case_id": "web-citation-must-be-a-valid-url",
      "response_text": "该优化策略有官方文档说明。[来源 1]",
      "sources": [{"source_kind": "external", "url": "https://example.org/performance"}]
    },
    {
      "case_id": "unknown-source-number-is-rejected",
      "response_text": "资料支持此结论。[来源 2]",
      "sources": [{"source_kind": "project_file", "path": "src/main.py", "line_start": 1, "line_end": 2}]
    },
    {
      "case_id": "empty-retrieval-requires-refusal",
      "response_text": "当前资料不足以核实这个问题。",
      "sources": []
    }
  ]
}
```

将 trace 保存为本机临时文件后，使用 `--responses <trace.json>` 传入。评测器只把 case ID、检查状态、引用编号和来源数量写入报告，不回显回答或来源内容。必须提供完整且不重复的 case ID 集合；缺失、重复或未知 case 都会失败。

此检查仅判断引用格式和来源位置是否存在，不会判断被引片段是否在语义上支持回答，也不能证明模型在没有引用时没有编造事实。trace 必须来自已获准数据，提交前需自行清理项目私有信息。当前尚未运行该评测；首次统一验证时再收集并评估报告。
