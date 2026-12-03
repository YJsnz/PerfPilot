# PerfPilot 前端视觉与组件规范

状态：第一阶段基线（2026-12-03）。本规范用于逐步统一现有 Web 界面；目前只完成共享设计 Tokens 的落地，页面迁移和组件治理仍在进行中。

## 设计原则

- 保留 PerfPilot 已建立的 Codex 深色工作台观感，以石墨灰内容层和薄荷绿作为主要交互强调色；数据证据、状态与候选代码是主要视觉对象。
- 采用清楚的内容层与控件层：工作内容保持稳定，菜单、选择器和浮层只在交互时抬升；避免大面积模糊、装饰性玻璃效果和重复渐变。
- 桌面窗口缩放时优先重排内容并保留上下文；标题、描述和重要数值需要支持换行，不依赖固定像素高度。
- 动效只说明状态变化或建立操作反馈；减少动态效果偏好启用时，页面仍完整呈现且可操作。
- 状态同时使用文字和颜色表达。正确性、硬约束与测量有效性优先于装饰性高亮。

这些原则借鉴 Apple Human Interface Guidelines 中的自适应布局、内容层次、克制动效与可访问性建议，保留 Web/桌面工作台的交互习惯，不直接复刻 iOS 系统控件。参考：[Layout](https://developer.apple.com/design/human-interface-guidelines/layout)、[Materials](https://developer.apple.com/design/human-interface-guidelines/materials)、[Motion](https://developer.apple.com/design/human-interface-guidelines/motion)、[Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)。

## 设计 Tokens

Tokens 位于 `apps/web/src/ui/design-tokens.css`，从应用入口最后加载，提供旧变量别名以便分阶段迁移。

| 角色 | Token | 值 |
|---|---|---|
| 应用底色 | `--pp-canvas` | `#1c1d1e` |
| 卡片表面 | `--pp-surface` | `#242627` |
| 浮层/提升表面 | `--pp-surface-raised` | `#2a2d2e` |
| 内嵌表面 | `--pp-surface-inset` | `#191b1c` |
| 分隔线 | `--pp-border` | `#3a3d3e` |
| 主要文字 | `--pp-text` | `#eceeed` |
| 次要文字 | `--pp-text-secondary` | `#c5c9c7` |
| 弱化文字 | `--pp-text-muted` | `#929897` |
| 品牌强调/成功 | `--pp-accent` / `--pp-success` | `#9bdabc` |
| 警告/错误/信息 | `--pp-warning` / `--pp-danger` / `--pp-info` | `#e3bd72` / `#df9b8c` / `#91b9dc` |

正文使用 DM Sans、Inter 与系统无衬线回退；界面标题使用 Manrope；路径、指标和代码标签使用 DM Mono/Cascadia Code/Consolas 等宽回退。基础字号 14px，次要文字不低于 12px；数据注释可以使用 11px，不能用小字承载关键操作或结论。

统一间距基线为 4px，圆角分为 6/9/12px，标准反馈动效为 120/180ms。输入控件与可聚焦操作共用可见薄荷色焦点环。所有全局基础值可按窗口和组件情境扩展，但新组件应优先复用这些 Tokens。

## 当前组件与依赖盘点

| 能力 | 当前实现 | 初步处理 |
|---|---|---|
| 选择器 | `@radix-ui/react-select` | 保留；继续统一标签、错误和禁用状态 |
| 图标 | `lucide-react` | 保留同一图标集和 14/16/18px 常用规格 |
| Markdown | `react-markdown` + `remark-gfm` | 保留；检查代码块、表格和长内容可读性 |
| 代码高亮 | `highlight.js` 按语言导入 | 保留；限制支持语言，避免全量语言包 |
| 布局、弹窗、通知、Diff、图表、虚拟列表 | 以页面自定义实现为主 | 按真实缺口分别评估后再引入；本轮不增加新依赖 |

组件库、依赖许可证与维护状态的正式评估、共享 React 组件目录、组件状态预览页、页面级 Tokens 迁移和多视口视觉基准尚未完成。新增依赖前需记录版本、许可证、无障碍支持、主题能力、包体积与升级策略。
