# Changelog

本项目遵循 [Keep a Changelog](https://keepachangelog.com/) 与语义化版本。

## 本次发布亮点（人话版）

一句话：**装上就不用管——AI 跑长任务中途卡住，它替你补“继续”；同时，只有你划定的项目/会话才会被自动“点头放行”，而且是“只读白名单 + 每次仅一次”，危险操作绝不自动放过。**

- **`↻` 按钮不再随升级消失**：以前靠重打 `app.asar` 拼进去，软件一更新、或换了自定义模型就没了；现在改成运行时 CDP 注入，不动文件、升级不丢、任意模型都显示。
- **自动点“允许”更精准**：可按“项目区”甚至“单个会话”决定要不要自动放行；没勾的一律照常弹卡。
- **放行清单能自己改，但危险工具死拦**：面板里可增删白名单；终端 / 文件写入 / Git / 钩子 / 密钥类工具即使写进白名单也拒绝。
- **断网不白等、报错不狂刷**：断网自动挂起不耗次数，出错按 20→40→80 秒退避，最多 3 次。
- **面板更好用**：项目可展开到具体会话、会话可搜索、中英双语。

## 0.10.0

### 输入区「↻」按钮改为 CDP 运行时注入（不再依赖 app.asar）
- **修复：输入区图标消失**。此前工具条按钮是把 preload 拼进 `app.asar` 注入的，Antigravity 升级、清理/重打 asar 就会丢；且旧定位逻辑用「模型名白名单」(glim/gemini/claude/deepseek…) 找模型选择器，用户换成苍蓝星轨的自定义模型（如 `codearts-plugin/openpangu-2.1-pro`）后匹配不到 → 图标消失。
- **新增 `lib/toolbar.mjs`**：通过 CDP 在**页面主世界**运行时注入「↻」按钮到模型选择器左侧，点击以浮层 iframe 打开控制台（`127.0.0.1:18797`）。**不改 `app.asar`**，Antigravity 升级不丢。
- **定位与模型名解耦**：优先用模型选择器的 `aria-label`（`Select model, current: …`）定位，其次回退文本启发式 → 任何自定义模型都能显示。
- **导航/重连自愈**：`Page.addScriptToEvaluateOnNewDocument` 保证换页后自动重注入；`MutationObserver` 保证 React 重渲染后被删也能补回；每会话只登记一次，超时保底重试。
- 接线：`cdp.mjs` 新增 `installToolbar()`；`supervisor.mjs` 新增 `maybeInstallToolbar()`（每连接一次）并接受 `dashboardUrl`；`server.mjs` 启动时传入实际端口。
- 真机验证：当前自定义模型 `codearts-plugin/openpangu-2.1-pro (magpie)` 下，`↻` 按钮已出现在模型选择器左侧同一行；点击弹出控制台 iframe（src=`http://127.0.0.1:18797/`），关闭正常。

## 0.9.0

### 工具白名单可在面板编辑 + 危险工具硬黑名单
- **新增「自动确认 → 工具白名单」编辑器**：在「自动确认」页可直接增删放行工具（每行一个），点「保存工具白名单」即写入 `autoConfirmTools` 并实时生效。开源后用户可自助配置，无需手改 `config.json`。
- **危险工具硬黑名单（fail-closed）**：终端/命令（`run_command`/`run_workflow`/`run_checks`/`bash`/`shell`/`powershell`/`exec`…）、文件写入/修改/删除（`write_file`/`edit_file`/`replace_file_content`/`apply_patch`/`delete_file`…）、Git、hook、凭据/密钥类工具，**即使被写进白名单也会被拒绝**，永不自动确认。三重拦截：`engine.sanitizeAutoConfirmTools()` → `supervisor.buildCfg()` 净化推送 → `responder.js` 内再按名称/前缀硬拒一次。
- **仍是安全底线**：任何工具都**只做 ONCE 临时放行**（`scope:1` 硬编码，无 GLOBAL/持久化选项）；项目/会话门禁不变。
- 面板安全说明文案同步更新，明确「白名单可编辑但危险类工具被硬拒、仅 ONCE」。

## 0.8.0

### 自动确认面板：项目区折叠 + 修复会话不显示
- **修复重复函数 Bug**：`loadConfirmProjects` 曾被定义两次，后者覆盖前者，导致项目下拉与会话列表都不加载。已收敛为单一实现。
- **改为「项目区折叠」交互**：不再用单独的下拉筛选。现在每个项目是一行，点项目名（▸/▾）就地展开其下活动会话，逐项勾选「放行」；勾「整项目」=该项目全部放行。去掉旧的独立会话区/下拉，体验更直观。
- **会话列表补强**：`/api/state` 会话新增 `projectName / steps / preview` 字段；控制台「会话」页新增搜索框（按标题/项目/ID），每行显示项目名 + 时间 + 步数，便于定位。
- **标题回退链**：title → preview → chapter_titles(.pb) → 空；并说明约 2180 条会话仅 ~85 条带标题（多数由插件自动创建、Antigravity 从未命名），故以项目+时间+步数辅助识别。

## 0.7.0

### 项目 / 会话精细授权
- **项目列表只显示「有活动会话」的项目**：以会话的 `annotations.archived` 判定，已归档项目（无活动会话）不再出现在授权列表里，与实际侧栏一致；被隐藏的归档项目数量会在面板下方注明。
- **新增按具体会话授权**：控制台「自动确认」面板新增会话列表（可按项目筛选、按标题 / ID 搜索），可只放行单个会话。勾选项目=整项目放行；勾选会话=仅该会话放行；二者叠加，均只在白名单 6 个工具上、且仅 ONCE。
- 配置新增 `autoConfirmSessions`（conversationId 列表）；放行器升级 `mw v3`（项目门禁 + 会话门禁）。
- `/api/projects` 现返回 `active / archived / visible` 统计；新增 `/api/sessions`（带标题回退、服务端缓存 12s）。

## 0.6.0

### 开源化重构
- **权限卡自动确认改由 CDP 主世界 responder 实现**：侧车进程通过 `--remote-debugging-port` 连接 Antigravity（Electron），用 `Runtime.evaluate` 把放行器注入页面主世界，并用 `Page.addScriptToEvaluateOnNewDocument` 在每次导航后自动重注入。**移除了对 `app.asar` 重打包的依赖**，也不再强依赖 `azure-orbit`。
- **支持按项目区授权**：可整体授权「所有项目区」，或「仅勾选项目」。控制台新增「自动确认」面板（总开关 / 模式切换 / 项目勾选 / CDP 连接状态 / 安全说明），每 5 秒刷新项目与待处理卡数。
- **跨平台安装器 + doctor**：`scripts/install.mjs` 跨平台给快捷方式追加调试参数（自动备份、可还原），`scripts/doctor.mjs` 自检调试端口 / CDP / 放行器 / 配置；`scripts/uninstall.mjs` 回滚。
- **默认 `autoConfirmMode = "selected"`**（仅勾选项目），更安全。
- 配置新增 `autoConfirmMode`、`autoConfirmProjects`；`autoConfirmTools` 固定 6 个白名单工具。
- 旧方案（拼接 `azure-orbit` customPreload 并重打 `app.asar`）归档到 `legacy/`，仅作历史存档，新架构不再需要。
- 新增：`README.md`（中英）、`LICENSE`(MIT)、`CHANGELOG.md`、`.gitignore`。

### 安全边界
- 只放行白名单 6 工具，且仅 ONCE；文件 / 终端 / Git / hook / 凭据卡永不自动确认；无 CDP 时 fail-closed 静默退回。

## 0.5.0 及更早（简述）
- 基于生命周期钩子（`hooks.json`）实现错误 / 截断 / 空回合自动续跑、自主循环、幂等护栏、循环守卫、断网挂起。
- 控制台面板（状态 / 统计 / 会话模式 / 设置 / 决策日志），sidecar 自动拉起，MCP 工具 `open_auto_continue_ui`。
- 早期权限卡自动确认通过 DOM 点击器 + 主世界放行器，以拼接 preload、重打 `app.asar` 的方式投递（Windows-only + 强依赖 orbit），已于 0.6.0 弃用并归档。
