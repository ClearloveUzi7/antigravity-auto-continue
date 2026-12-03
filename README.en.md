<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="auto-continue: an Antigravity plugin that resumes sessions after transient errors, truncated output, or thought-only turns">
</p>

<p align="center">
  <a href="./README.md"><img src="https://img.shields.io/badge/%E4%B8%AD%E6%96%87-readme-e6ecf8?labelColor=151a28" alt="中文 README"></a>
  <img src="https://img.shields.io/badge/license-MIT-5eead4?labelColor=151a28" alt="License: MIT">
  <img src="https://img.shields.io/badge/version-0.3.1-5eead4?labelColor=151a28" alt="Version 0.3.1">
</p>

`auto-continue` is a plugin for the Antigravity desktop app. When a turn ends because of a transient error, a token/invocation limit, or a "thought-only" turn with no visible output, it sends the continue message for you. It also knows when not to: permanent errors (401/403) are skipped, user cancellations are left alone, and normal completions are untouched by default.

<p align="center">
  <img src="./assets/readme/workflow.svg" width="100%" alt="Workflow: SessionStart, PreInvocation, model turn, PostInvocation, Stop. When Stop decides to resume it returns continue and the model turn runs again.">
</p>

| Toolbar `↻` button | Dashboard |
| --- | --- |
| <img src="./assets/readme/toolbar.png" alt="Composer toolbar with the ↻ button next to the model picker"> | <img src="./assets/readme/dashboard.png" alt="Auto Continue dashboard: status, today's stats, sessions, recent events"> |

## Features

- Resume on transient errors (timeouts, resets, 5xx, 429); skip permanent ones.
- Resume when output is cut off by a token or invocation limit.
- Resume turns that produced only internal reasoning.
- Cooldown with exponential backoff (20s → 40s → 80s), 3 consecutive resumes by default; any user message resets the count.
- Suspend while offline without spending retries.
- Autonomous loop per session with an iteration cap and a stop marker.
- Idempotency guard: tells the model whether the previous tool call finished.
- Loop guard: warns when the same tool or text repeats.
- Dashboard (native side pane, MCP tool, optional toolbar button); the service starts itself.
- Bilingual UI: the dashboard follows your system language (English or Chinese) and has a manual switch in the top-right corner.

## Install

Requires the Antigravity desktop app and Node.js 22+. No npm dependencies.

Add this repository to your plugin manager, or clone it manually and restart Antigravity:

```bash
git clone https://github.com/ClearloveUzi7/antigravity-auto-continue \
  ~/.gemini/config/plugins/auto-continue
```

On Windows: `%USERPROFILE%\.gemini\config\plugins\auto-continue`.

Failure recovery is on by default. Commands, typed in any session:

| Command | Effect |
| --- | --- |
| `/auto-continue status` | Show this session's mode and counters |
| `/auto-continue loop` | Keep going even after normal completion |
| `/auto-continue on` | Back to the default mode |
| `/auto-continue off` | Disable for this session |

For autonomous loops, set a stop marker in the dashboard or in `config.json` (`"loopStopMarker": "<<<TASK COMPLETE>>>"`). When the model writes that marker on its own line, the loop ends.

## Optional toolbar button

Antigravity's plugin API does not expose the composer toolbar. `toolbar/apply.mjs` appends a small script to the renderer preload and repacks `app.asar`, so this step modifies the app's installation and currently requires the `azure-orbit` patch to be installed. Skip it if you do not need the button; the side pane and the MCP tool work without it.

Double-click `toolbar/install-toolbar-button.cmd`, close Antigravity, and the window reinstalls and relaunches the app. The original preload is kept as `customPreload.js.bak-auto-continue` for rollback.

## Configuration

Edit `config.json` in the plugin directory, or use the dashboard's settings tab (it backs up to `config.json.bak` before saving). All defaults live in `DEFAULT_CONFIG` in [`lib/engine.mjs`](./lib/engine.mjs).

## Limits

- No startup recovery: after Antigravity restarts, old sessions are not resumed automatically.
- Hooks block: cooldown and offline waits hold the Stop phase, up to `hookBudgetMs` (100 s by default).
- The loop guard nudges the model; it does not force-stop a turn.
- Only verified on Windows.

## Tests

```bash
node tests/simulate.mjs
node tests/dashboard.mjs
node tests/mcp-autostart.mjs
```

All three run in temporary directories and never touch your real data.

## Credits and license

The decision logic is ported from [HsiangNianian/dsh-auto-continue](https://github.com/HsiangNianian/dsh-auto-continue) (MIT). [MIT](./LICENSE) © 2026 ClearloveUzi7, including the original copyright notice.

<p align="center">
  <a href="https://github.com/oil-oil/beautify-github-readme"><img src="./assets/readme/made-with-beautify.svg" width="300" alt="README made with beautify-github-readme"></a>
</p>
