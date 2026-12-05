# PerfPilot 前端视觉与组件规范

状态：分阶段实施中（2026-12-05）。共享 Tokens、桌面应用外壳与 Agent、优化工作台、CUDA Lab、SkillHub、设置、项目树及文件预览的样式切片已落地；页面级覆盖、可视验收和组件迁移仍在进行中。

## 设计原则

- 保留 PerfPilot 已建立的 Codex 深色工作台观感，以石墨灰内容层和薄荷绿作为主要交互强调色；数据证据、状态与候选代码是主要视觉对象。
- 采用清楚的内容层与控件层：工作内容保持稳定，菜单、选择器和浮层只在交互时抬升；避免大面积模糊、装饰性玻璃效果和重复渐变。
- 桌面窗口缩放时优先重排内容并保留上下文；标题、描述和重要数值需要支持换行，不依赖固定像素高度。
- 动效只说明状态变化或建立操作反馈；减少动态效果偏好启用时，页面仍完整呈现且可操作。
- 状态同时使用文字和颜色表达。正确性、硬约束与测量有效性优先于装饰性高亮。

这些原则借鉴 Apple Human Interface Guidelines 中的自适应布局、内容层次、克制动效与可访问性建议，保留 Web/桌面工作台的交互习惯，不直接复刻 iOS 系统控件。参考：[Layout](https://developer.apple.com/design/human-interface-guidelines/layout)、[Materials](https://developer.apple.com/design/human-interface-guidelines/materials)、[Motion](https://developer.apple.com/design/human-interface-guidelines/motion)、[Accessibility](https://developer.apple.com/design/human-interface-guidelines/accessibility)。

## 设计 Tokens

Tokens 位于 `apps/web/src/ui/design-tokens.css`，从应用入口最后加载，提供旧变量别名以便分阶段迁移。共享 `Button` / `IconButton` 原语位于 `apps/web/src/ui/primitives/Button.tsx`，支持 primary/secondary/quiet/danger、紧凑/标准尺寸、图标、必填图标按钮名称、原生 disabled、加载期间的 `aria-busy`/防重复提交/进度图标和自定义 class；设置页模型连接测试、优化台启动及组件预览已使用加载态。加载旋转遵循系统减少动态效果偏好。其他业务页面仍待迁移。

## 组件预览

开发预览入口为 `/component-preview`。页面展示按钮变体/尺寸/禁用/忙碌反馈、图标按钮可访问名称、表单错误与禁用、成功/警告/运行中提示、空态、加载态、真实 GlobalSearch 命令面板及危险操作确认弹窗。删除确认共用 `primitives/DestructiveConfirmationDialog.tsx`，预览确认只更新本地提示，不触碰项目数据。新增基础原语后应将默认、键盘焦点、鼠标交互、禁用、加载及错误状态补充到该页面；当前页面覆盖的是第一批共享原语，尚非全应用 Storybook。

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

正文使用 DM Sans、Inter 与系统无衬线回退；界面标题使用 Manrope；路径、指标和代码标签使用 DM Mono/Cascadia Code/Consolas 等宽回退。当前共享字号刻度为 12/13/15/19/26px（xs 到 xl），正文字号 15px，Token 化的次要文字不低于 12px。仍有历史页面使用硬编码小字号，需逐页迁移；任何关键操作或结论不能只用小字承载。

统一间距基线为 4px，圆角分为 6/9/12px，标准反馈动效为 120/180ms。输入控件与可聚焦操作共用可见薄荷色焦点环。所有全局基础值可按窗口和组件情境扩展，但新组件应优先复用这些 Tokens。

## 当前组件与依赖盘点

| 能力 | 当前实现 | 初步处理 |
|---|---|---|
| 选择器 | `@radix-ui/react-select` | 保留；继续统一标签、错误和禁用状态 |
| 图标 | `lucide-react` | 保留同一图标集和 14/16/18px 常用规格 |
| Markdown | `react-markdown` + `remark-gfm` | 保留；检查代码块、表格和长内容可读性 |
| 代码高亮 | `highlight.js` 按语言导入 | 保留；限制支持语言，避免全量语言包 |
| 弹窗 | 导入、设置、全局搜索、项目删除和候选回滚确认使用 `@radix-ui/react-dialog` | Radix 管理模态焦点与读屏语义；导入期间禁用关闭，破坏性操作显示影响说明及分离的取消/危险确认操作 |
| 布局、通知、Diff、图表、虚拟列表 | 以页面自定义实现为主 | 按真实缺口分别评估后再引入；避免重复引入完整 UI 套件 |

组件库、依赖许可证与维护状态的正式评估、共享 React 组件目录、组件状态预览页、页面级 Tokens 迁移和多视口视觉基准尚未完成。新增依赖前需记录版本、许可证、无障碍支持、主题能力、包体积与升级策略。

## 开源组件评估记录

基于官方文档/仓库在 2026-12-03 核对；Radix Dialog 在 2026-12-05 实际引入前重新检查官方 API、版本和许可证。仓库活跃度会变化；每次实际引入或升级时需重新看 Releases、Security、维护状态与安装体积。

| 缺口 | 候选 | 官方信息 | PerfPilot 决定 |
|---|---|---|---|
| 选择器、菜单、弹窗、提示 | Radix Select 2.4.1；Dialog 1.3.2 | MIT；官方 Dialog 文档说明模态焦点管理、读屏标题/描述和 Escape 关闭；TypeScript API。 | 搜索、导入、设置及破坏性操作确认已采用 Dialog；后续逐项评估 Tooltip/Popover，不叠加第二套完整 UI Kit。 |
| 可调整工作区分栏 | `react-resizable-panels` | MIT；提供 React 可调整分组面板，仓库保有提交历史与集成示例。 | 候选优先级高；等 P7 布局拆分时引入并检查键盘调整、最小尺寸和持久化。 |
| 命令面板 | `cmdk` | MIT；无样式 React 命令菜单/组合框，支持键盘导航与筛选；体积和无障碍表现仍需在本应用评估。 | 与现有 Radix Dialog 组合评估；先做全局搜索/命令统一设计，再决定是否新增依赖。 |
| 代码编辑/差异 | CodeMirror 6 | MIT；模块化编辑器，官方开发已从 GitHub 迁移到维护者站点；GitHub 镜像仓库归档不代表上游停止维护。 | 若只读浏览继续用 highlight.js；在需要编辑、长文件或多语言编辑体验时才引入 CodeMirror packages。Monaco 暂缓，避免首屏体积上升。 |
| 实验样本图 | Recharts | MIT；React + D3 图表组件，支持以组件组合定制。 | 当前先用轻量 SVG/表格；当 P7 展示分布图需求落地后，再比较按需加载 Recharts 与原生 SVG 的包体积/交互。 |
| 大型文件树、历史记录 | TanStack Virtual | MIT；无头虚拟列表，提供 React 与多框架适配。 | 只有真实文件/事件列表达到导致滚动卡顿的规模，且经浏览器测量后才引入。 |

### 当前 Web 依赖锁定

`apps/web/package.json` 中 13 个直接依赖均使用精确版本；pnpm lockfile 保存完整传递树和 integrity。当前直接依赖与许可证如下（以安装包 manifest 为准，升级后需重新检查）：

| 依赖 | 版本 | 许可证 | 用途 |
|---|---:|---|---|
| `@radix-ui/react-select` | 2.4.1 | MIT | 可访问选择器 |
| `@radix-ui/react-dialog` | 1.3.2 | MIT | 搜索/导入/设置弹窗、破坏性操作确认、焦点管理与读屏语义 |
| `@vitejs/plugin-react` | 6.1.2 | MIT | Vite React 集成 |
| `highlight.js` | 11.12.0 | BSD-3-Clause | 按语言导入的语法高亮 |
| `lucide-react` | 1.61.0 | ISC | 图标 |
| `react` / `react-dom` | 19.3.1 | MIT | UI runtime |
| `react-markdown` | 10.1.0 | MIT | Markdown 渲染 |
| `remark-gfm` | 4.0.1 | MIT | GFM Markdown 扩展 |
| `typescript` | 7.0.2 | Apache-2.0 | 类型检查/构建 |
| `vite` | 8.3.5 | MIT | 开发服务器与打包 |
| `@types/react` / `@types/react-dom` | 19.3.0 | MIT | React 类型定义 |

`pnpm audit` 在 2026-12-04 对含开发依赖的树检查未报告已知漏洞；新增 Radix Dialog 后于 2026-12-05 再次运行 `corepack pnpm@10 audit`，也未发现已知漏洞。这些结果只是对应日期的公告快照，不保证后续没有新公告。升级策略：一次升级一个依赖，先核对上游 release notes、API/React peer compatibility、许可证和安全公告，再审阅 lockfile 传递变化；在统一验证阶段运行构建与相应用例，记录回滚版本。删除依赖前须确认全仓导入、按需 chunk 和插件用途都已移除。当前没有自动定期扫描。

当前只确认候选开源组件的公开许可证与官方能力描述；尚未锁定候选组件版本、测包体积或在应用原型中审查键盘/屏幕阅读器行为，因此不把这些候选项目标记为已集成。Radix 与 cmdk、图表和编辑器的组合仍需按真实页面原型检查。

## 当前样式分层

`main.tsx` 先加载历史页面样式，再按共享基础、Agent 对话、优化工作台、CUDA Lab、SkillHub、设置、项目树、交互状态的顺序加载渐进迁移层。新样式优先使用上述 Tokens，不改动业务状态或实验逻辑。组件级样式仍可能覆盖全局默认；新增/重做页面时需减少硬编码字号，并将交互状态放在所属组件的可读样式层中。当前仍有多份历史 CSS 使用紧凑字号、重复选择器和硬编码颜色，需在页面迁移与统一视觉验收中继续收敛。
