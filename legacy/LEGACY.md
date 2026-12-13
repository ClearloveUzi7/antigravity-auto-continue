# legacy/ — 已弃用（仅存档）

这里的文件属于 **0.5.0 及更早** 的旧自动确认投递方案，**已弃用**，新架构（0.6.0+）**不再需要**，保留只为历史对照/回滚参考，请勿在新环境使用。

## 旧方案做了什么

它把工具栏按钮与「自动确认」的 preload 脚本拼接进 **`azure-orbit` 补丁** 的
`azure-orbit/runtime/dist/customPreload.js` 末尾，然后调用 orbit 的 `scripts/deploy.mjs`
**重新打包 8.5MB 的 `app.asar`** 来投递到渲染进程。

问题：
- 每次 Antigravity 升级都会覆盖 `app.asar`，必须手动重跑，普通用户难以操作；
- 强依赖 `azure-orbit` 插件（它本身也是改 `app.asar` 的补丁，两个 hack 叠加）；
- 仅 Windows（一堆 `.bat` + `%LOCALAPPDATA%` 硬编码路径）；
- 按版本号字符串拼接，Antigravity 一换版本就错位。

## 新方案（0.6.0+）

改为 **CDP 侧车注入**：`dashboard` sidecar 读 `DevToolsActivePort` 连上 Antigravity(CDP)，
用 `Runtime.evaluate` 把主世界放行器（`lib/responder.js`）注入页面主世界，并用
`Page.addScriptToEvaluateOnNewDocument` 在每次导航后自动重注入。**不改 `app.asar`，零 orbit 依赖，跨平台。**

## 归档文件清单（原先位于 `toolbar/`）

| 文件 | 旧用途 |
| --- | --- |
| `preload-buttons.js` | DOM 点击器 + 主世界放行器的拼接源（被拼进 orbit customPreload） |
| `apply.mjs` | 调 orbit `deploy.mjs` 重打 `app.asar` |
| `install.mjs` | 把 `preload-buttons.js` 拼进 orbit 的 `customPreload.js` |
| `check-installed.mjs` | 检查是否已拼接安装 |
| `install-toolbar-button.cmd` | Windows 一键安装脚本 |
| `deploy_autoconfirm.bat` | Windows 部署/重打脚本 |
| `redeploy-and-restart.bat` | Windows 重部署并重启脚本 |

> 这些文件保持原样未改动，仅从 `toolbar/` 移动至此。
