<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="auto-continue: an Antigravity plugin that auto-resumes stalled sessions / 会话中断后自动续跑">
</p>

<p align="center">
  <a href="./README.zh.md"><img src="https://img.shields.io/badge/简体中文-readme-e6ecf8?labelColor=151a28" alt="中文 README"></a>
  <a href="https://github.com/ClearloveUzi7/antigravity-auto-continue/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-5eead4?labelColor=151a28" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/version-0.3.1-5eead4?labelColor=151a28" alt="Version 0.3.1">
  <img src="https://img.shields.io/badge/node.js-%E2%89%A522-5eead4?labelColor=151a28" alt="Node.js ≥ 22">
  <img src="https://img.shields.io/badge/dependencies-0-5eead4?labelColor=151a28" alt="Zero dependencies">
</p>

**A long task stops halfway because of one timeout, a 503, or a "thinking only" turn with no reply, and you have to come back and type "continue" yourself.** `auto-continue` hooks into Antigravity's lifecycle events and says it for you, and it knows when **not** to.

**中文简介**：长任务因临时错误、输出截断或"只想不说"而中断时，本插件自动替你发送"继续"，并知道什么时候不该续。完整说明见 **[中文文档](./README.zh.md)**。

It works as soon as it is installed. By default it only recovers from failures and leaves your normally completed turns alone.

<p align="center">
  <img src="./assets/readme/workflow.svg" width="100%" alt="Workflow: SessionStart, PreInvocation, model turn, PostInvocation, Stop. When Stop decides to resume it returns continue and the model turn runs again.">
</p>

## Interface

| `↻` button in the composer toolbar | Dashboard |
| --- | --- |
| <img src="./assets/readme/toolbar.png" alt="Composer toolbar with the ↻ button next to the model picker"> | <img src="./assets/readme/dashboard.png" alt="Auto Continue dashboard: status, today's stats, sessions, recent events"> |

The dashboard refreshes every 5 seconds. Every setting can be changed there, each session's mode can be switched individually, and the decision log is visible.

## Features

- **Resume on transient errors**: timeouts, connection resets, 5xx, 429 and so on. Permanent errors such as 401 / 403 are skipped instead of retried.
- **Resume on limit hits**: when output is cut off by a token or invocation limit, it continues from where it stopped.
- **Resume silent turns**: when the model produced only internal reasoning and no visible reply or tool call, it is asked to continue.
- **Cooldown and backoff**: consecutive resumes in one session back off 20s → 40s → 80s, 3 times by default. Any message from you resets the count.
- **Suspend while offline**: when the network is down it waits without spending retries, and resumes when the network is back.
- **Autonomous loop**: `/auto-continue loop` keeps a session going even after normal completion, until it writes the completion marker or reaches the iteration cap.
- **Idempotency guard**: the resume message says whether "the previous tool call finished / may not have finished", so work is not repeated.
- **Loop guard**: when the same tool is called with the same arguments over and over, or the same output repeats, the model is told to change approach.
- **Dashboard**: three entry points (native side pane, MCP tool, toolbar `↻` button), and the service starts itself.
- **Bilingual UI**: the dashboard follows your system language (English or Chinese) and has a manual switch in the top-right corner that is remembered.

## Install

Requires the Antigravity desktop app and Node.js 22 or newer (below 22.5 only session titles are not shown). No npm dependencies.

**With the plugin manager**: add this repository, install, then restart Antigravity.

**Manually**:

```bash
git clone https://github.com/ClearloveUzi7/antigravity-auto-continue \
  ~/.gemini/config/plugins/auto-continue
```

Then restart Antigravity. On Windows the path is `%USERPROFILE%\.gemini\config\plugins\auto-continue`.

## Quick start

Failure recovery is on by default after installation; there is nothing to do. To control it, type in any session:

| Command | Effect |
| --- | --- |
| `/auto-continue status` | Show this session's mode and counters |
| `/auto-continue loop` | Autonomous loop for this session: keep going after normal completion |
| `/auto-continue on` | Back to the default mode |
| `/auto-continue off` | Disable for this session |

When using the autonomous loop, also set a completion marker, in the dashboard's **Settings** tab or in `config.json`:

```json
{
  "resumeCompletedTurns": true,
  "loopStopMarker": "<<<TASK COMPLETE>>>"
}
```

When the model writes that marker on a line of its own, the loop stops.

## Three ways to open the dashboard

1. **Toolbar `↻` button**: an in-app floating panel in the bottom-right corner. It can be dragged and closes with Esc. See the next section.
2. **`+` menu in the top-right of a session → Auto Continue**: native side pane.
3. **Ask the agent to call the MCP tool** `open_auto_continue_ui`.

The dashboard service is started automatically by the hooks; you do not need to start it anywhere first.

## Toolbar `↻` button (optional)

Antigravity's plugin API does not expose the composer toolbar. The button works by appending a standalone script to the renderer's preload: `toolbar/install.mjs` splices in `toolbar/preload-buttons.js`, and `toolbar/apply.mjs` repacks `app.asar`.

This step modifies `app.asar` in the app's installation directory, and currently only works in an environment where the `azure-orbit` patch is already installed (it borrows that patch's preload injection channel). If you do not need the button, skip this step entirely; the other two entry points work as usual.

1. Double-click `toolbar/install-toolbar-button.cmd` (or run it from PowerShell).
2. Close Antigravity. The window detects this, installs, and reopens the app.
3. `↻` appears in the toolbar at the bottom of the input box, to the left of the model picker.

Rollback: the original file is backed up as `azure-orbit/runtime/dist/customPreload.js.bak-auto-continue`. Copy it back and repack.

## Configuration

`config.json` lives in the plugin directory. The dashboard's **Settings** tab can change every key and backs up to `config.json.bak` before saving. For the full set of defaults see `DEFAULT_CONFIG` in [`lib/engine.mjs`](./lib/engine.mjs).

| Key | Default | Description |
| --- | --- | --- |
| `enabled` | `true` | Master switch |
| `resumeSilentTurns` | `true` | Also resume turns that only thought and did not reply |
| `resumeCompletedTurns` | `false` | Default session mode: `false` = failure recovery only, `true` = autonomous loop |
| `loopMaxIterations` | `0` | Iteration cap for the autonomous loop, 0 = unlimited |
| `loopStopMarker` | `""` | Completion marker |
| `graceMs` | `3000` | Wait before resuming |
| `cooldownMs` / `backoffFactor` / `backoffMaxMs` | `20000` / `2` / `300000` | Cooldown and backoff |
| `maxConsecutive` | `3` | Maximum consecutive resumes |
| `classify` | `true` | Only retry transient errors |
| `pauseWhenOffline` | `true` | Suspend while offline |
| `guardTools` / `loopGuard` | `true` / `true` | Idempotency guard / loop guard |
| `continueText*` | Built-in Chinese | Wording of the resume messages; editable, so you can write them in English |

## Known limitations

- **No startup recovery**: after Antigravity restarts, old sessions are not resumed automatically.
- **Hooks block**: cooldown and offline waits hold the Stop phase, up to `hookBudgetMs` (100 seconds by default).
- **The loop guard nudges rather than interrupts**: it injects a hint telling the model to change approach; it does not force-stop the turn.
- Only verified on Windows. Hook behaviour should be the same on other platforms, but there is no test data for them.
- The toolbar button depends on `azure-orbit` and modifies `app.asar`; it has to be reinstalled after an Antigravity upgrade.

## Tests

```bash
node tests/simulate.mjs        # decision logic regression
node tests/dashboard.mjs       # dashboard API + MCP
node tests/mcp-autostart.mjs   # service auto-start
node tests/i18n.mjs            # every Chinese UI string has an English counterpart
```

All suites run in temporary directories and never read or write your real data.

## Credits and license

The decision logic is ported from [HsiangNianian/dsh-auto-continue](https://github.com/HsiangNianian/dsh-auto-continue) (MIT), with the runtime layer rewritten for Antigravity lifecycle hooks.

[MIT](./LICENSE) © 2026 ClearloveUzi7, including the original copyright notice.

<p align="center">
  <a href="https://github.com/oil-oil/beautify-github-readme"><img src="./assets/readme/made-with-beautify.svg" width="300" alt="README made with beautify-github-readme"></a>
</p>
