<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="AGY-Auto-Continue: an Antigravity plugin that auto-resumes stalled sessions / 会话中断后自动续跑">
</p>

<p align="center">
  <a href="./README.zh.md"><img src="https://img.shields.io/badge/简体中文-readme-e6ecf8?labelColor=151a28" alt="中文 README"></a>
  <a href="https://github.com/ClearloveUzi7/antigravity-auto-continue/blob/main/LICENSE"><img src="https://img.shields.io/badge/license-MIT-5eead4?labelColor=151a28" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/version-0.10.0-5eead4?labelColor=151a28" alt="Version 0.10.0">
  <img src="https://img.shields.io/badge/node.js-%E2%89%A522-5eead4?labelColor=151a28" alt="Node.js ≥ 22">
  <img src="https://img.shields.io/badge/dependencies-0-5eead4?labelColor=151a28" alt="Zero dependencies">
</p>

**AGY-Auto-Continue** (中文名：**反重力自动续跑**) — When a long task stops halfway because of one timeout, a 503, or a "thinking only" turn with no reply, you shouldn't have to come back and type "continue" yourself. It hooks into Antigravity's lifecycle, says it for you, and knows when **not** to.

**中文简介**：长任务因临时错误、输出截断或“只想不说”而中断时，本插件自动替你补一句“继续”，并知道什么时候不该插手。详见 **[中文文档](./README.zh.md)**。

It works as soon as it is installed. By default it only recovers from failures and leaves your normally completed turns alone.

<p align="center">
  <img src="./assets/readme/workflow.svg" width="100%" alt="Workflow: SessionStart, PreInvocation, model turn, PostInvocation, Stop. When Stop decides to resume it returns continue and the model turn runs again.">
</p>

## What we improved in 0.10.0 — and why it matters

This release is mostly about **making it usable and safe for everyone, not just the author's machine.** In plain terms:

- **The `↻` button no longer breaks on updates.** It used to be grafted into the app by repacking `app.asar`, so any Antigravity update — or switching to a custom model — could make it vanish. It is now injected at runtime through CDP: no file surgery, it survives upgrades, and it shows up next to *any* model, including custom ones.
- **Auto-approving permission cards is now per project / per session, and safe by default.** You pick which project (or single session) may auto-approve; everything else keeps prompting. Only a fixed whitelist of read-only / interactive tools is ever approved, and only **once** per request.
- **You can edit that whitelist from the dashboard, but dangerous tools are hard-blocked.** Terminal, file writes, Git, hooks and credential tools are refused even if you type them into the whitelist.
- **Errors and offline are handled gracefully.** When the network drops it waits without burning retries, and it backs off 20s → 40s → 80s instead of hammering.
- **The dashboard is easier to navigate.** Projects fold open to their live sessions, sessions are searchable, titles fall back so anonymous sessions are still identifiable, and the UI is bilingual.

**The goal:** install it, forget it — it keeps long tasks moving without you babysitting, and it never silently approves something risky.

## Interface

| `↻` button in the composer toolbar | Dashboard |
| --- | --- |
| <img src="./assets/readme/toolbar.png" alt="Composer toolbar with the ↻ button next to the model picker"> | <img src="./assets/readme/dashboard.png" alt="AGY-Auto-Continue dashboard: status, today's stats, sessions, recent events"> |

The dashboard refreshes every 5 seconds. Every setting can be changed there, each session's mode can be switched individually, and the decision log is visible.

## Features

### Keeping stalled sessions moving (the core)

- **Resume on transient errors**: timeouts, connection resets, 5xx, 429 and so on. Permanent errors such as 401 / 403, bad credentials, out-of-balance/billing, unknown model, context overflow and invalid request are **skipped instead of retried** — retrying them would only waste time.
- **Add your own retryable errors**: `retryableErrorPatterns` lets you list extra substrings that should always be treated as retryable.
- **Resume truncated output**: when output is cut off by a token or invocation limit, it continues from where it stopped without redoing finished work.
- **Resume silent turns**: when the model produced only internal reasoning and no visible reply or tool call, it is asked to speak or act.
- **Cooldown and backoff, not hammering**: consecutive resumes in one session back off 20s → 40s → 80s (capped by `backoffMaxMs`), 3 times by default. Any message from you resets the count.
- **Suspend while offline**: when the network is down it waits without spending retries, and resumes when the network is back.
- **Autonomous loop**: `/auto-continue loop` (or `resumeCompletedTurns`) keeps a session going even after normal completion, until it writes the completion marker or reaches the iteration cap.
- **Idempotency guard**: the resume message says whether "the previous tool call finished / may not have finished", so work is not repeated.
- **Loop guard**: when the same tool is called with the same arguments over and over, or the same output repeats, the model is told to change approach.
- **Per-session control**: `/auto-continue status | loop | on | off`, stored per conversation, so one session can loop while others stay in plain recovery mode.
- **Fully editable prompts**: every resume message is a template (`continueText*`) with placeholders — rewrite them in your own words, including English.

### Auto-confirm permission cards (opt-in, per project / per session)

- **Choose the scope**: `all` project areas, or `selected` — only the projects (or single sessions) you tick. Everything else keeps prompting.
- **Fixed read-only whitelist**: only the tools in `autoConfirmTools` are ever approved. The default is 6 safe tools: `manage_task`, `search_web`, `update_focus`, `update_steps`, `invoke_subagent`, `send_message`.
- **ONCE only**: approval uses `scope: 1` — there is no "always allow" or persistent grant.
- **Hard denylist (fail-closed)**: terminal/command, file write/edit/delete, Git, hook and credential/secret tools are refused **even if you type them into the whitelist**. Enforced in three layers (engine → supervisor → in-page responder).
- **Editable whitelist** straight from the dashboard — no need to hand-edit `config.json`.
- **Only live projects**: the project list shows projects with active sessions; archived ones are hidden.
- **Fails closed without CDP**: if the debug connection is unavailable, it keeps prompting instead of approving blindly.

### The runtime `↻` button

- Injected at runtime over CDP, sitting next to the model picker; located by the picker's `aria-label` (`Select model, …`), so it works with **any** model, including custom ones mounted by other tools.
- It never touches `app.asar`, so it **survives Antigravity upgrades** — no repacking, no reinstall.
- It re-injects itself after page navigation and after React re-renders, so it does not vanish mid-session.
- Clicking it opens the dashboard as a draggable floating panel (Esc to close).

### Dashboard

- **Three entry points**: native side pane, the `↻` button, and the MCP tool `open_auto_continue_ui`.
- **Starts itself** (fixed port 18797) — nothing to launch by hand. Refreshes every 5 seconds.
- **Tabs**: Status, Today's stats, Sessions, Settings, Decision log, and Auto-confirm.
- **Sessions**: searchable by title / project / id; each row shows project name + time + step count. Titles fall back `title → preview → chapter title → short id`, so sessions the app never named are still identifiable.
- **Projects fold open** to their live sessions.
- **Per-session actions**: switch a single session's mode, reset its counters, reset stats, and change every setting (auto-backed up to `config.json.bak`).

### Safety & privacy

- The dashboard binds to `127.0.0.1` and gates `/api/*` behind a per-run token + origin check.
- Your `config.json` (local settings, project paths) is git-ignored; only the clean `config.example.json` is published.
- Everything runs locally — no telemetry; the only outbound lookup is a DNS probe used to detect whether you are offline.

## Install

Requires the Antigravity desktop app and Node.js 22 or newer (below 22.5 only session titles are not shown). No npm dependencies.

**With the plugin manager**: add this repository, install, then restart Antigravity.

**Manually**:

```bash
git clone https://github.com/ClearloveUzi7/antigravity-auto-continue \
  ~/.gemini/config/plugins/auto-continue
```

Then restart Antigravity. On Windows the path is `%USERPROFILE%\.gemini\config\plugins\auto-continue`.

For the `↻` button and auto-confirm to attach over CDP, run the one-time installer once (it adds the debug flag to the Antigravity shortcut, with a backup that `scripts/uninstall.mjs` can roll back):

```bash
node scripts/install.mjs
```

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
2. **`+` menu in the top-right of a session → AGY-Auto-Continue**: native side pane.
3. **Ask the agent to call the MCP tool** `open_auto_continue_ui`.

The dashboard service is started automatically by the hooks; you do not need to start it anywhere first.

## The `↻` button (injected at runtime)

Older versions grafted this button into the app by repacking `app.asar` and depended on the `azure-orbit` patch. **That is gone.** As of 0.10.0 the button is injected at runtime through CDP (Chrome DevTools Protocol), so:

- It no longer touches `app.asar`, so it **survives Antigravity upgrades** — no repacking, no reinstall after an update.
- It finds the model picker by its `aria-label` (`Select model, …`) instead of a hard-coded model-name list, so it works with **any** model, including custom ones mounted by other tools.
- It re-injects itself after navigation and after React re-renders, so it does not vanish mid-session.

If the button is ever missing, the other two ways to open the dashboard (side pane / MCP tool) still work, and `node scripts/doctor.mjs` will tell you what is off.

## Configuration

`config.json` lives in the plugin directory. The dashboard's **Settings** tab can change every key and backs up to `config.json.bak` before saving. A clean starter is provided as [`config.example.json`](./config.example.json); the full set of defaults is `DEFAULT_CONFIG` in [`lib/engine.mjs`](./lib/engine.mjs).

| Key | Default | Description |
| --- | --- | --- |
| `enabled` | `true` | Master switch |
| `resumeSilentTurns` | `true` | Also resume turns that only thought and did not reply |
| `resumeCompletedTurns` | `false` | Default session mode: `false` = failure recovery only, `true` = autonomous loop |
| `loopMaxIterations` | `0` | Iteration cap for the autonomous loop, 0 = unlimited |
| `loopStopMarker` | `""` | Completion marker |
| `guardTools` | `true` | Idempotency guard (tell the model whether the last tool finished) |
| `loopGuard` | `true` | Loop guard (nudge the model when it repeats itself) |
| `injectSessionHint` | `true` | Inject a short `/auto-continue` usage hint into new sessions |
| `verbose` | `true` | Write `auto-continue.log` |
| `graceMs` | `3000` | Wait before resuming |
| `cooldownMs` / `backoffFactor` / `backoffMaxMs` | `20000` / `2` / `300000` | Cooldown and exponential backoff |
| `maxConsecutive` | `3` | Maximum consecutive resumes |
| `classify` | `true` | Only retry transient errors |
| `retryableErrorPatterns` | `""` | Extra substrings to always treat as retryable (one per line) |
| `pauseWhenOffline` | `true` | Suspend while offline |
| `offlineCheckMs` / `offlineMaxWaitMs` | `15000` / `300000` | How often to re-check the network / how long to wait at most |
| `hookBudgetMs` | `100000` | Max time a Stop phase may spend waiting (must stay under the hook timeout) |
| `loopToolRepeat` | `5` | Repeated tool+args hits before the loop guard nudges |
| `loopRepeatText` | `4` | Repeated identical outputs before the loop guard nudges |
| `loopGuardRewarnAfter` | `5` | Turns before re-warning after a loop hint |
| `continueText*` | Built-in Chinese | Wording of the resume messages (templates with placeholders; rewrite in English if you like) |
| `autoConfirm` | `true` | Auto-approve permission cards (whitelist only) |
| `autoConfirmMode` | `selected` | `all` = every project area, `selected` = only the projects/sessions you pick |
| `autoConfirmProjects` | `[]` | Project folder URIs allowed to auto-approve (in `selected` mode) |
| `autoConfirmSessions` | `[]` | Individual conversation ids allowed to auto-approve (finer than projects; additive) |
| `autoConfirmTools` | 6 read-only tools | Whitelist, editable in the dashboard; dangerous tools are refused even if listed |
| `autoConfirmSubmit` | `true` | Legacy DOM-clicker compat flag (unused by the current CDP architecture) |

## Known limitations

- **No startup recovery**: after Antigravity restarts, old sessions are not resumed automatically.
- **Hooks block**: cooldown and offline waits hold the Stop phase, up to `hookBudgetMs` (100 seconds by default).
- **The loop guard nudges rather than interrupts**: it injects a hint telling the model to change approach; it does not force-stop the turn.
- **CDP attachment needs the debug flag**: the `↻` button and auto-confirm rely on Antigravity being launched with the debugging port (added by `scripts/install.mjs`). Without it, auto-confirm fails closed (keeps prompting) and the button is absent.
- **No automatic model failover**: this release does not switch to a backup model when one keeps failing; it resumes / retries the same session. (Planned separately.)
- Only verified on Windows. Hook behaviour should be the same on other platforms, but there is no test data for them.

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
