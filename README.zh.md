<p align="center">
  <img src="./assets/readme/hero.zh.svg" width="100%" alt="AGY-Auto-Continue（反重力自动续跑）：Antigravity 插件，对话卡住或报错中断时自动帮你续上">
</p>

<p align="center">
  <a href="./README.md"><img src="https://img.shields.io/badge/English-homepage-e6ecf8?labelColor=151a28" alt="English README"></a>
  <a href="https://github.com/ClearloveUzi7/antigravity-auto-continue/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-5eead4?labelColor=151a28" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/version-0.10.0-5eead4?labelColor=151a28" alt="Version 0.10.0">
  <img src="https://img.shields.io/badge/node.js-%E2%89%A522-5eead4?labelColor=151a28" alt="Node.js ≥ 22">
  <img src="https://img.shields.io/badge/dependencies-0-5eead4?labelColor=151a28" alt="Zero dependencies">
</p>

**AGY-Auto-Continue（反重力自动续跑）** —— 让 AI 帮你跑一个长任务时，它经常跑到一半突然停住：可能是网络抖了一下、服务器临时报错、字数超了被截断，或者它只顾着在后台“想”，半天不回你话。以前你只能守在电脑前，发现停了就手动敲一句“继续”。这个插件就是替你干这件事的：**发现对话意外卡住，它自动替你补一句“继续”**；而如果是你主动点了停止、密钥/配置填错这种硬性错误，或者任务本来就正常做完了，它就不会乱插手。

**English**: Auto-resumes stalled Antigravity sessions after transient errors, truncated output, or thought-only turns. See the **[English README](./README.md)**.

装上就能用，不用做任何复杂设置。

<p align="center">
  <img src="./assets/readme/workflow.zh.svg" width="100%" alt="工作流程：模型每跑完一轮就检查一次，意外中断就自动续跑，硬性错误跳过，你手动点停或正常完成就不干预">
</p>

## 这次改进了什么（人话版）

一句话：**装上就不用管——AI 跑长任务中途卡住，它替你补“继续”；同时，只有你划定的项目/会话才会被自动“点头放行”，而且是“只读白名单 + 每次仅一次”，危险操作绝不自动放过。**

- **`↻` 按钮不再随升级消失**：以前是把一段脚本拼进 `app.asar` 硬塞进去的，软件一更新、或换了自定义模型，按钮就没了。现在改成**运行时通过 CDP 注入**——不动 `app.asar`、升级不丢、任意模型（含别人挂的自定义模型）都能显示。
- **自动点“允许”更精准、更安全**：可以按“项目区”，甚至细化到“单个会话”决定要不要自动放行；没勾的地方一律照常弹卡。只放行固定的只读小工具，且**每个请求只放行一次**。
- **放行清单能自己改，但危险工具死拦**：面板里可增删白名单；终端 / 文件写入 / Git / 钩子 / 密钥类工具，**即使写进白名单也照样拒绝**。
- **断网不白等、报错不狂刷**：断网时自动挂起、不浪费重试次数；出错时按 20→40→80 秒逐次退避，默认最多 3 次。
- **面板更好用**：项目可以展开看到它下面的具体会话、会话能搜索、没名字的会话也能靠“标题回退”认出来、界面中英双语。

**目的**：装完就忘掉它——长任务自己往下走，不用你盯着；同时绝不偷偷替你放行有风险的操作。

## 长什么样

| 输入框旁边的 `↻` 小按钮 | 控制面板 |
| --- | --- |
| <img src="./assets/readme/toolbar.png" alt="输入框底部工具栏里的 ↻ 按钮"> | <img src="./assets/readme/dashboard.zh.png" alt="AGY-Auto-Continue 控制面板：运行状态、今日统计、会话列表、最近记录"> |

控制面板每 5 秒自动刷新。你可以一眼看到今天自动续了多少次、每个聊天窗口现在是什么状态，也能随时点按钮暂停或改设置。

## 它能帮你做什么（全特性）

### 一、把卡住的对话接着跑起来（核心）

- **临时报错自动接着跑**：遇到超时、断连、服务器繁忙（5xx / 429）等临时故障，自动接着干。若是密钥错了（401 / 403）、余额/账单问题、模型不存在、上下文超长、请求非法这类“改了配置才能好”的硬性错误，它**直接跳过、不会傻等死磕**。
- **可以自己加“该重试”的关键词**：`retryableErrorPatterns` 让你补充额外的错误关键词，命中就一律按可重试处理。
- **字数超了被截断时接着写**：AI 写代码或长文章写到一半被系统截断，自动让它从断点往下接，不重头来过、不重复已完成的部分。
- **AI“光想不说”时推它一把**：有时候 AI 只输出了一堆思考过程，画面上什么都没给你，插件会提醒它把话说出来或继续干活。
- **越错越慢、最多试 3 次**：不会一秒钟疯狂重试把服务器刷爆——连续出错时按 20 秒、40 秒、80 秒（有上限）再试，默认连续 3 次还不行就停手；只要你自己在框里发了一句话，计数立刻清零。
- **断网了先等着**：电脑没网时它会自动挂起，不白白浪费重试次数，等网好了再继续。
- **挂机连轴转模式**：想让 AI 做完一轮后不用你催、自己接着做下一轮，在聊天框发一句 `/auto-continue loop` 就行；设好结束暗号或轮数上限，它做完整个大任务就会自己停下来。
- **防重复、防死循环**：续跑时会自动带上一句提醒，告诉 AI“刚才那一步已经做完/可能没做完”，避免重复删改；如果 AI 一直原地打转做同一件事或反复输出同样内容，也会提醒它换个思路。
- **每个窗口单独控制**：`/auto-continue status | loop | on | off` 按会话分别生效，可以让一个窗口挂机循环、其他窗口照常只在出错时救场。
- **提示词全可改**：插件替你发出去的那几句“请继续”都是模板（`continueText*`，带占位符），可以改成你自己的语气，甚至改成英文。

### 二、自动放行权限卡（可选，按项目区 / 单个会话）

- **放行范围你自己定**：可选“所有项目区”，或“只放行你勾选的项目/单个会话”，其余一律照常弹卡。
- **只放行固定的只读小工具**：只对 `autoConfirmTools` 里的工具自动点“允许”。默认 6 个安全工具：`manage_task`、`search_web`、`update_focus`、`update_steps`、`invoke_subagent`、`send_message`。
- **每个请求只放一次**：用的是 `scope: 1` 临时放行，**没有“永久允许/记住”选项**，不会一劳永逸地放开。
- **危险工具死拦（fail-closed）**：终端/命令、文件写入/修改/删除、Git、钩子、密钥凭据类工具，**即使你把它写进白名单也照样拒绝**。三层拦截：引擎 → 调度 → 页面内放行器。
- **白名单可自己改**：面板里直接增删，不必手改 `config.json`。
- **只显示有活动的项目**：项目列表只列还有活动会话的项目，已归档的自动隐藏。
- **连不上 CDP 就“安全失败”**：调试端口没开时它不会瞎点，而是继续弹卡让你手动确认。

### 三、输入区 `↻` 按钮（运行时注入）

- 运行时通过 CDP 注入在模型选择器旁边，靠选择器的 `aria-label`（`Select model, …`）定位，**任何模型都能显示**（含别人挂的自定义模型）。
- 全程不碰 `app.asar`，**Antigravity 升级后也不会丢**，不用重打包、不用重装。
- 换页、React 重渲染后会自动补回来，用着用着不会突然消失。
- 点它就在右下角弹出可拖动的浮层面板，按 `Esc` 关闭。

### 四、控制面板

- **三种打开方式**：软件侧边栏、`↻` 按钮、让 AI 调 `open_auto_continue_ui` 工具。
- **后台自己起**（固定端口 18797），不用你提前开黑窗口；每 5 秒自动刷新。
- **分页**：运行状态、今日统计、会话、设置、决策日志、自动确认。
- **会话页**：可按标题/项目/ID 搜索，每行显示项目名 + 时间 + 步数；没标题的会话会按 `标题 → 预览 → 章节标题 → 短 ID` 回退，尽量让你认得出是哪个。
- **项目可折叠**：点项目就地展开它下面的活动会话。
- **单个会话可操作**：切换某个会话的模式、清零它的计数、重置统计、修改任意设置（保存前自动备份成 `config.json.bak`）。

### 五、安全与隐私

- 面板只监听 `127.0.0.1`，`/api/*` 还要过一次“每次运行随机 token + 来源校验”。
- 你的 `config.json`（本地设置、项目路径）被 `.gitignore` 忽略，仓库里只发布干净的 `config.example.json`。
- 全部在本地运行，无遥测；唯一的外部动作是用 DNS 探测“现在有没有断网”。

## 怎么安装

电脑上需要先装好 **Antigravity 桌面版** 和 **Node.js 22 或更高版本**。不需要额外装其他依赖。

**方法一：在插件管理器里装**

打开 Antigravity 的插件管理器，把本仓库地址加进去安装，然后重启一下软件。

**方法二：手动下载到插件目录**

把项目克隆到插件目录，然后重启 Antigravity：

```bash
git clone https://github.com/ClearloveUzi7/antigravity-auto-continue \
  ~/.gemini/config/plugins/auto-continue
```

> Windows 用户的插件目录是：`%USERPROFILE%\.gemini\config\plugins\auto-continue`

要让 `↻` 按钮和自动放行能通过 CDP 连上软件，**再跑一次安装脚本**（它给 Antigravity 快捷方式补上调试端口参数，并自动备份，`scripts/uninstall.mjs` 可一键还原）：

```bash
node scripts/install.mjs
```

## 怎么用

装好并重启后，**故障自动续跑默认就是打开的**，你什么都不用按，正常用就行。

想单独控制某一个聊天窗口，直接在那个聊天框里发送下面任意一条指令：

| 输入内容 | 效果 |
| --- | --- |
| `/auto-continue status` | 看看当前这个窗口是什么模式、已经续跑了几次 |
| `/auto-continue loop` | 开启「挂机连轴转」：做完一轮也会自动继续下一轮 |
| `/auto-continue on` | 恢复默认的「只管故障续跑」模式 |
| `/auto-continue off` | 在当前这个窗口里暂时关闭自动续跑 |

如果你开了挂机连轴转，建议去控制面板的「设置」里填一个**完成暗号**（比如 `<<<TASK COMPLETE>>>`），或者在 `config.json` 里写上：

```json
{
  "resumeCompletedTurns": true,
  "loopStopMarker": "<<<TASK COMPLETE>>>"
}
```

告诉 AI“全部做完后单独一行输出这句暗号”，插件看到这句暗号就会自动停下。

## 怎么打开控制面板（三种办法）

控制面板会在后台自己启动，不用你提前开黑窗口。想看它的时候有三种方式：

1. **点输入框旁的 `↻` 按钮**：点一下直接在软件右下角弹出小窗口，能拖动，按 `Esc` 关掉。
2. **点聊天窗口右上角的 `+` 菜单 → AGY-Auto-Continue**：直接在软件侧边栏里打开。
3. **直接跟 AI 说**：“帮我打开 AGY-Auto-Continue 控制台”（它会调用 `open_auto_continue_ui` 工具帮你弹出来）。

## `↻` 按钮（运行时注入，不再改 app.asar）

旧版本是靠把一段脚本拼进 `app.asar`、还依赖 `azure-orbit` 补丁来塞入这个按钮的——**这套做法已经废弃**。0.10.0 起，按钮改为**运行时通过 CDP（Chrome DevTools 协议）注入**，所以：

- 不再碰 `app.asar`，**Antigravity 升级后也不会丢**，不用重打包、不用每次重装。
- 靠模型选择器的 `aria-label`（`Select model, …`）来定位，而不是写死的模型名清单，所以**任何模型都能显示**，包括别人挂的自定义模型。
- 换页、React 重渲染后会自动补回来，用着用着不会突然消失。

万一按钮没出来，另外两种打开面板的方式（侧边栏 / 让 AI 调工具）照样能用，`node scripts/doctor.mjs` 会告诉你哪一步没对上。

## 常用设置说明

插件目录里的 `config.json` 存着所有设置，**更推荐直接在控制面板的「设置」页点选修改**，点保存会自动把旧配置备份成 `config.json.bak`，不怕改坏。仓库里给了一份干净的起点 [`config.example.json`](./config.example.json)；完整默认参数见 [`lib/engine.mjs`](./lib/engine.mjs) 里的 `DEFAULT_CONFIG`。

| 设置项 | 默认值 | 用人话解释 |
| --- | --- | --- |
| `enabled` | `true` | 总开关，关掉后所有窗口都不再自动续跑 |
| `resumeSilentTurns` | `true` | AI 光思考不说话时，要不要自动推它一把 |
| `resumeCompletedTurns` | `false` | 新窗口默认模式：`false` = 只在出错时救场，`true` = 一路挂机循环 |
| `loopMaxIterations` | `0` | 挂机循环最多跑几轮，填 `0` 表示不限制 |
| `loopStopMarker` | `""` | 完成暗号，AI 输出这行字就停止挂机 |
| `guardTools` | `true` | 防重复护栏：告诉 AI 上一步工具到底做完没有 |
| `loopGuard` | `true` | 防原地打转：AI 反复做同一件事时提醒它换方法 |
| `injectSessionHint` | `true` | 新会话里注入一条简短的 `/auto-continue` 用法提示 |
| `verbose` | `true` | 写运行日志 `auto-continue.log` |
| `graceMs` | `3000` | 发现卡住后等几毫秒再发“继续”（默认 3 秒） |
| `cooldownMs` / `backoffFactor` / `backoffMaxMs` | `20000` / `2` / `300000` | 冷却时间 / 逐次翻倍退避 / 退避上限 |
| `maxConsecutive` | `3` | 连续出错最多试几次就放弃（默认 3 次） |
| `classify` | `true` | 是否区分临时故障和硬性错误（建议开着） |
| `retryableErrorPatterns` | `""` | 额外“该重试”的错误关键词，一行一个 |
| `pauseWhenOffline` | `true` | 断网时暂停等待，不白白消耗重试次数 |
| `offlineCheckMs` / `offlineMaxWaitMs` | `15000` / `300000` | 多久探一次网络 / 最多等多久 |
| `hookBudgetMs` | `100000` | 单次收尾阶段最多等待多久（需小于钩子超时） |
| `loopToolRepeat` | `5` | 同一工具+参数重复几次就触发防打转提醒 |
| `loopRepeatText` | `4` | 连续几次输出完全相同内容就触发提醒 |
| `loopGuardRewarnAfter` | `5` | 提醒后隔几轮再重复提醒 |
| `continueText*` | 内置中文 | 插件替你发出去的那几句“请继续”提示词模板，可自己改（含英文） |
| `autoConfirm` | `true` | 是否自动点“允许”（仅限白名单工具） |
| `autoConfirmMode` | `selected` | `all` = 所有项目区 / `selected` = 只放行你勾选的项目/会话 |
| `autoConfirmProjects` | `[]` | 允许自动放行的项目文件夹 URI（`selected` 模式用） |
| `autoConfirmSessions` | `[]` | 允许自动放行的具体会话 ID（比项目更精细，可叠加） |
| `autoConfirmTools` | 6 个只读工具 | 放行白名单（面板可改）；危险工具即使写进来也会被拒 |
| `autoConfirmSubmit` | `true` | 旧版 DOM 点击器兼容项（新架构已不使用） |

## 使用前要知道的限制

- **重启软件不会接着跑旧对话**：如果你把 Antigravity 关掉重开，之前还没跑完的旧对话不会自动接续。
- **冷却等待会占住结束阶段**：断网等待或出错冷却期间，那轮对话状态会暂时停在收尾中（最长默认 100 秒）。
- **死循环护卫是“提醒”不是“强制掐断”**：它会在下一次对话里提醒 AI 换个方法，不会强行中止当前生成。
- **CDP 连接需要调试端口**：`↻` 按钮和自动放行都依赖 Antigravity 用调试端口启动（由 `scripts/install.mjs` 加好）。没有它时，自动放行会“安全失败”地继续弹卡，按钮也不会出现。
- **暂不支持“模型自动切换/故障转移”**：这一版不会在一个模型反复失败时自动换备用模型，而是对同一会话继续重试/续跑（该能力另行规划）。
- **目前只在 Windows 上做过完整测试**：其他系统原理相同，但没有实机跑过。

## 自测脚本（给开发者看）

```bash
node tests/simulate.mjs        # 核心续跑判定逻辑测试
node tests/dashboard.mjs       # 控制面板接口与工具测试
node tests/mcp-autostart.mjs   # 后台服务自动拉起测试
node tests/i18n.mjs            # 中英文界面文案完整性检查
```

四套测试都在临时目录里跑，不会动你真实的聊天记录和配置。

## 致谢与开源协议

核心的续跑判定逻辑移植自 [HsiangNianian/dsh-auto-continue](https://github.com/HsiangNianian/dsh-auto-continue)（MIT 协议），并针对 Antigravity 的插件钩子重写了运行层与控制面板。

基于 [MIT 协议](./LICENSE) 开源 © 2026 ClearloveUzi7（保留原作者 HsiangNianian 的版权声明）。

<p align="center">
  <a href="https://github.com/oil-oil/beautify-github-readme"><img src="./assets/readme/made-with-beautify.svg" width="300" alt="README made with beautify-github-readme"></a>
</p>
