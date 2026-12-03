<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="auto-continue：Antigravity 插件，会话因临时错误、输出截断或只思考不回复而中断时自动续跑">
</p>

<p align="center">
  <a href="https://github.com/ClearloveUzi7/antigravity-auto-continue/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-5eead4?labelColor=151a28" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/version-0.3.1-5eead4?labelColor=151a28" alt="Version 0.3.1">
  <img src="https://img.shields.io/badge/node.js-%E2%89%A522-5eead4?labelColor=151a28" alt="Node.js ≥ 22">
  <img src="https://img.shields.io/badge/dependencies-0-5eead4?labelColor=151a28" alt="Zero dependencies">
  <a href="./README.en.md"><img src="https://img.shields.io/badge/English-readme-e6ecf8?labelColor=151a28" alt="English README"></a>
</p>

长任务跑到一半，模型因为一次超时、一段 503、或者"只想不说"的空回合停住了——你得回到窗口手动敲一句"继续"。`auto-continue` 挂在 Antigravity 的生命周期钩子上，替你把这句话说出口，并且知道什么时候**不该**说。

装上即生效：默认只做故障恢复，不改你正常完成的回合。

<p align="center">
  <img src="./assets/readme/workflow.svg" width="100%" alt="工作流程：SessionStart、PreInvocation、模型回合、PostInvocation、Stop 依次执行；Stop 判定需要续跑时返回 continue 回到模型回合；临时错误续跑，永久错误跳过，用户取消不干预">
</p>

## 界面

| 输入框工具栏的 `↻` 按钮 | 控制台面板 |
| --- | --- |
| <img src="./assets/readme/toolbar.png" alt="输入框底部工具栏：加号、↻ 按钮、模型选择器"> | <img src="./assets/readme/dashboard.png" alt="Auto Continue 控制台：运行状态、今日统计、会话列表、最近记录"> |

面板每 5 秒刷新，可改全部设置、切换单个会话的模式、查看决策日志。

## 功能

- **临时性错误自动续跑**：超时、连接重置、5xx、429 等；401 / 403 这类永久性错误直接跳过，不做无意义重试。
- **超限续跑**：输出触到 token 或调用上限被截断时，从截断处继续。
- **空回合续跑**：模型只输出了内部推理、没有任何可见回复或工具调用时，提醒它继续。
- **冷却与退避**：同一会话连续续跑按 20s → 40s → 80s 退避，默认最多 3 次；你一发言，计数清零。
- **断网挂起**：检测到断网就等，不消耗重试次数，网络回来再续。
- **自主循环**：`/auto-continue loop` 让会话在正常完成后也继续，直到写出完成标记或到达轮数上限。
- **幂等护栏**：续跑消息附带"上一步工具已完成 / 可能未完成"，避免重复执行。
- **循环守卫**：同一工具带同样参数连续重复、或连续输出相同内容时，提醒模型换方法。
- **控制台**：原生侧栏面板、MCP 工具、工具栏 `↻` 按钮三种入口，服务自动拉起。
- **中英双语界面**：面板按系统语言自动选择中文或英文，右上角可手动切换并记住。

## 安装

需要 Antigravity 桌面版和 Node.js 22 或更高版本（22.5 以下只是不显示会话标题）。无任何 npm 依赖。

**用插件管理器**：把本仓库地址添加进去，安装后重启 Antigravity。

**手动**：

```bash
git clone https://github.com/ClearloveUzi7/antigravity-auto-continue \
  ~/.gemini/config/plugins/auto-continue
```

然后重启 Antigravity。Windows 上对应路径是 `%USERPROFILE%\.gemini\config\plugins\auto-continue`。

## 快速开始

安装后默认已开启故障恢复，不需要任何操作。想控制它，在任意会话里输入：

| 命令 | 作用 |
| --- | --- |
| `/auto-continue status` | 查看本会话的模式与续跑计数 |
| `/auto-continue loop` | 本会话进入自主循环：正常完成也继续 |
| `/auto-continue on` | 回到默认模式 |
| `/auto-continue off` | 本会话关闭自动续跑 |

开自主循环时建议同时设一个完成标记，在面板「设置」里填，或写进 `config.json`：

```json
{
  "resumeCompletedTurns": true,
  "loopStopMarker": "<<<TASK COMPLETE>>>"
}
```

模型单独一行写出这个标记，循环即停止。

## 控制台的三种入口

1. **工具栏 `↻` 按钮**：点开是应用内右下角浮层，可拖动，Esc 关闭。见下一节。
2. **会话右上角 `+` 菜单 → Auto Continue**：原生侧栏面板。
3. **让 agent 调用 MCP 工具** `open_auto_continue_ui`。

控制台服务会由钩子自动拉起，不需要先去点哪里。

## 工具栏 `↻` 按钮（可选）

Antigravity 的插件接口不开放输入框工具栏。这个按钮的做法是往渲染进程的 preload 里追加一段独立的脚本：`toolbar/install.mjs` 把 `toolbar/preload-buttons.js` 拼进去，`toolbar/apply.mjs` 重新打包 `app.asar`。

这一步会改动应用安装目录里的 `app.asar`，而且当前只支持已经装了 `azure-orbit` 补丁的环境（借它注入 preload 的通道）。不需要按钮的话完全不用做这一步，另外两种入口照样可用。

1. 双击 `toolbar/install-toolbar-button.cmd`（或在 PowerShell 里运行它）。
2. 关闭 Antigravity。窗口会检测到并自动安装，然后重新打开应用。
3. 输入框底部工具栏、模型选择器左边出现 `↻`。

回滚：安装前的原文件备份为 `azure-orbit/runtime/dist/customPreload.js.bak-auto-continue`，覆盖回去再重新打包即可。

## 配置

`config.json` 位于插件目录，面板「设置」页可以改全部项，保存前自动备份为 `config.json.bak`。完整默认值见 [`lib/engine.mjs`](./lib/engine.mjs) 里的 `DEFAULT_CONFIG`。

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `enabled` | `true` | 总开关 |
| `resumeSilentTurns` | `true` | 只思考不回复的回合也续跑 |
| `resumeCompletedTurns` | `false` | 默认会话模式：`false` 仅故障恢复，`true` 自主循环 |
| `loopMaxIterations` | `0` | 自主循环轮数上限，0 不限 |
| `loopStopMarker` | `""` | 完成标记 |
| `graceMs` | `3000` | 续跑前等待 |
| `cooldownMs` / `backoffFactor` / `backoffMaxMs` | `20000` / `2` / `300000` | 冷却与退避 |
| `maxConsecutive` | `3` | 连续续跑上限 |
| `classify` | `true` | 只重试临时性错误 |
| `pauseWhenOffline` | `true` | 断网时挂起 |
| `guardTools` / `loopGuard` | `true` / `true` | 幂等护栏 / 循环守卫 |
| `continueText*` | 内置中文 | 续跑提示文案，可自定义 |

## 已知限制

- **没有启动恢复**：Antigravity 重启后不会自动续跑旧会话。
- **钩子是阻塞的**：冷却和断网等待会占住 Stop 阶段，最长 `hookBudgetMs`（默认 100 秒）。
- **循环守卫是提醒而不是打断**：它注入提示让模型换方法，不会强制终止回合。
- 只在 Windows 上实际验证过；其它平台的钩子行为应当一致，但没有测试数据。
- 工具栏按钮依赖 `azure-orbit`，且会修改 `app.asar`；Antigravity 升级后需要重新安装。

## 测试

```bash
node tests/simulate.mjs        # 判定逻辑回归
node tests/dashboard.mjs       # 控制台 API + MCP
node tests/mcp-autostart.mjs   # 服务自动拉起
```

三套测试都在临时目录里运行，不读写你的真实数据。

## 致谢与许可

核心判定逻辑移植自 [HsiangNianian/dsh-auto-continue](https://github.com/HsiangNianian/dsh-auto-continue)（MIT），运行层改为 Antigravity 生命周期钩子。

[MIT](./LICENSE) © 2026 ClearloveUzi7，含 HsiangNianian 的原始版权声明。

<p align="center">
  <a href="https://github.com/oil-oil/beautify-github-readme"><img src="./assets/readme/made-with-beautify.svg" width="300" alt="README made with beautify-github-readme"></a>
</p>
