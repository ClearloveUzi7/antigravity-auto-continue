// Live end-to-end check against the REAL plugin data dir (no PLUGIN_DATA override).
// Uses throwaway conversation ids (selftest-*) and resets them through the dashboard API afterwards.
// Usage: node tests/live-e2e.mjs [--cdp <port>] [--no-click]
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PLUGIN_ROOT, HOOK_DASHBOARD_PORT } from "../lib/engine.mjs";

const root = PLUGIN_ROOT;
const args = process.argv.slice(2);
const argOf = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : undefined; };
const cdpPort = Number(argOf("--cdp") || process.env.CDP_PORT || 0);
const doClick = !args.includes("--no-click");

const results = [];
function check(name, cond, detail = "") {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? "  -- " + detail : ""}`);
}

function hook(name, payload) {
  const t = Date.now();
  const r = spawnSync(process.execPath, [path.join(root, "hooks", name)], {
    input: JSON.stringify(payload), encoding: "utf8", timeout: 20000,
  });
  let out = {};
  try { out = JSON.parse((r.stdout || "").trim() || "{}"); } catch { out = { _raw: r.stdout }; }
  return { out, ms: Date.now() - t, status: r.status, stderr: r.stderr || "" };
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "agy-live-e2e-"));
const transcript = path.join(tmp, "transcript.jsonl");
const writeTranscript = (entries) => fs.writeFileSync(transcript, entries.map((e, i) => JSON.stringify({ step_index: i, ...e })).join("\n") + "\n");
const plannerText = (content) => ({ type: "PLANNER_RESPONSE", source: "MODEL", status: "DONE", content, thinking: "", tool_calls: [] });
const plannerSilent = () => ({ type: "PLANNER_RESPONSE", source: "MODEL", status: "DONE", content: null, thinking: "only thinking", tool_calls: [] });
const plannerTool = (name, a) => ({ type: "PLANNER_RESPONSE", source: "MODEL", status: "DONE", content: null, thinking: "", tool_calls: [{ name, args: a }] });
const toolResult = (content) => ({ type: "GENERIC", source: "MODEL", status: "DONE", content });
const user = (content) => ({ type: "USER_INPUT", source: "USER_EXPLICIT", status: "DONE", content });

const tag = Date.now().toString(36);
const conv = (n) => `selftest-${tag}-${n}`;
const base = (state) => `http://127.0.0.1:${state.port || HOOK_DASHBOARD_PORT}`;
const api = async (b, p, body) => {
  const r = await fetch(b + p, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {});
  return r.json();
};

console.log("== A. hooks (real data dir, throwaway conversations) ==");
let r = hook("session-start.mjs", { conversationId: conv(0), source: "startup" });
const ssText = JSON.stringify(r.out);
check("session-start: exit 0 + hint injected", r.status === 0 && /auto-continue/.test(ssText), `${r.ms}ms keys=${Object.keys(r.out).join(",")}`, r);

r = hook("pre-invocation.mjs", { conversationId: conv(0), lastUserInput: "/auto-continue status", initialNumSteps: 1 });
check("pre-invocation: /auto-continue status -> systemMessage", r.status === 0 && /auto-continue/.test(JSON.stringify(r.out)), `${r.ms}ms`, r);
r = hook("pre-invocation.mjs", { conversationId: conv(0), lastUserInput: "please fix the bug", initialNumSteps: 1 });
check("pre-invocation: normal input -> no output", r.status === 0 && Object.keys(r.out).length === 0, `${r.ms}ms`, r);

writeTranscript([user("fix bug"), plannerTool("run_command", { CommandLine: "npm test" }), toolResult("exit 1"), plannerSilent()]);
r = hook("stop.mjs", { conversationId: conv(1), terminationReason: "ERROR", error: "ETIMEDOUT connection timed out", fullyIdle: true, transcriptPath: transcript });
check("stop: transient ERROR -> continue", r.out.decision === "continue" && /\[auto-continue\]/.test(r.out.reason || ""), `${r.ms}ms`, r);

writeTranscript([user("hello"), plannerSilent()]);
r = hook("stop.mjs", { conversationId: conv(2), terminationReason: "NO_TOOL_CALL", fullyIdle: true, transcriptPath: transcript });
check("stop: silent turn -> continue", r.out.decision === "continue", `${r.ms}ms`, r);

writeTranscript([user("do the thing"), plannerText("still working on it")]);
r = hook("pre-invocation.mjs", { conversationId: conv(3), lastUserInput: "/auto-continue loop", initialNumSteps: 1 });
r = hook("stop.mjs", { conversationId: conv(3), terminationReason: "NO_TOOL_CALL", fullyIdle: true, transcriptPath: transcript });
check("stop: loop mode -> continue on normal completion", r.out.decision === "continue", `${r.ms}ms`, r);

hook("pre-invocation.mjs", { conversationId: conv(4), lastUserInput: "/auto-continue off", initialNumSteps: 1 });
r = hook("stop.mjs", { conversationId: conv(4), terminationReason: "ERROR", error: "ETIMEDOUT connection timed out", fullyIdle: true, transcriptPath: transcript });
check("stop: session mode off -> no action", Object.keys(r.out).length === 0, `${r.ms}ms`, r);

r = hook("stop.mjs", { conversationId: conv(5), terminationReason: "ERROR", error: "401 Unauthorized: invalid api key", fullyIdle: true, transcriptPath: transcript });
check("stop: permanent 401 -> no action", Object.keys(r.out).length === 0, `${r.ms}ms`, r);

r = hook("stop.mjs", { conversationId: conv(5), terminationReason: "USER_CANCELED", fullyIdle: true, transcriptPath: transcript });
check("stop: USER_CANCELED -> no action", Object.keys(r.out).length === 0, `${r.ms}ms`, r);

r = hook("post-invocation.mjs", { conversationId: conv(1), transcriptPath: transcript });
check("post-invocation: exit 0", r.status === 0, `${r.ms}ms keys=${Object.keys(r.out).join(",")}`, r);

console.log("== B. dashboard service (hook-spawned instance) ==");
let runtime = {};
try { runtime = JSON.parse(fs.readFileSync(path.join(os.homedir(), ".gemini", "antigravity", "plugin_data", "auto-continue", "runtime.json"), "utf8")); } catch {}
let b = `http://127.0.0.1:${HOOK_DASHBOARD_PORT}`;
let state;
try { state = await api(b, "/api/state"); } catch (e) { console.log("   18797 not reachable, falling back to runtime.json:", e.message); b = base(runtime); state = await api(b, "/api/state"); }
check("GET /api/state on live instance", !!state && !!state.config, b);
check("session titles resolved (>=1 titled)", Array.isArray(state.sessions) && state.sessions.some((s) => s.title && !/^selftest-/.test(s.title)), `${state.sessions.filter((s) => s.title).length}/${state.sessions.length} titled`);
check("loop mode applied to conv(3)", (state.sessions.find((s) => s.id === conv(3)) || {}).mode === "loop");
check("off mode applied to conv(4)", (state.sessions.find((s) => s.id === conv(4)) || {}).mode === "off");
const sc = state.sessions.find((s) => s.id === conv(1)) || {};
check("continue counted on conv(1)", Number(sc.count) >= 1, `count=${sc.count}`);
const unauth = await fetch(b + "/api/state", { headers: { Origin: "https://evil.example" } });
check("foreign Origin -> 401", unauth.status === 401, String(unauth.status));

console.log("== C. MCP server (real env) ==");
const mcp = spawnSync(process.execPath, [path.join(root, "mcp-server.mjs")], {
  encoding: "utf8", timeout: 20000,
  input: [
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2024-11-05", capabilities: {}, clientInfo: { name: "live-e2e", version: "0" } } },
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
    { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "open_auto_continue_ui", arguments: {} } },
  ].map((o) => JSON.stringify(o)).join("\n") + "\n",
});
const lines = (mcp.stdout || "").split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
const tl = lines.find((o) => o.id === 2), tc = lines.find((o) => o.id === 3);
check("mcp tools/list has open_auto_continue_ui", tl && tl.result && tl.result.tools.some((t) => t.name === "open_auto_continue_ui"));
const tcText = tc ? JSON.stringify(tc.result || tc.error) : mcp.stderr;
check("mcp tools/call -> alive", tc && tc.result && !tc.result.isError && /127\.0\.0\.1:\d+/.test(tcText), tcText.slice(0, 160));

console.log("== D. cleanup throwaway conversations ==");
// /api/session/reset 只清计数（对应面板上的「清零」），模式要单独经 /api/mode 设回 default
for (let i = 0; i <= 5; i++) { await api(b, "/api/mode", { conversationId: conv(i), mode: "default" }); await api(b, "/api/session/reset", { conversationId: conv(i) }); }
const after = await api(b, "/api/state");
const left = after.sessions.filter((s) => s.id.startsWith(`selftest-${tag}`));
check("selftest conversations reset (count=0, mode=default)", left.every((s) => !s.count && s.mode === "default"), `${after.sessions.length} sessions remain, ${left.length} selftest entries`);
check("mode files removed for selftest", !fs.existsSync(path.join(os.homedir(), ".gemini", "antigravity", "plugin_data", "auto-continue", "modes", `${conv(3)}.json`)));
// 面板没有「删除会话」接口：把本次产生的空壳条目从 state.json 里直接摘掉，免得在用户面板里留下 selftest-* 行
try {
  const sf = path.join(os.homedir(), ".gemini", "antigravity", "plugin_data", "auto-continue", "state.json");
  const st = JSON.parse(fs.readFileSync(sf, "utf8"));
  let n = 0;
  for (const k of Object.keys(st.conversations || {})) if (k.startsWith(`selftest-${tag}-`)) { delete st.conversations[k]; n++; }
  fs.writeFileSync(sf, JSON.stringify(st, null, 2) + "\n");
  const fin = await api(b, "/api/state");
  check("selftest entries removed from live state", !fin.sessions.some((s) => s.id.startsWith(`selftest-${tag}`)), `${n} removed, ${fin.sessions.length} sessions remain`);
} catch (e) { check("selftest entries removed from live state", false, String(e)); }
fs.rmSync(tmp, { recursive: true, force: true });

console.log("== E. renderer (CDP " + (cdpPort || "n/a") + ") ==");
if (!cdpPort) {
  console.log("SKIP  no --cdp port given");
} else {
  let targets = [];
  try { targets = await (await fetch(`http://127.0.0.1:${cdpPort}/json`)).json(); } catch (e) { console.log("   /json failed:", e.message); }
  const pages = targets.filter((t) => t.type === "page" && t.webSocketDebuggerUrl);
  check("CDP reachable, page targets found", pages.length > 0, `${pages.length} page(s)`);
  const evalIn = (ws, expression) => new Promise((resolve) => {
    const ws2 = new WebSocket(ws);
    const timer = setTimeout(() => { try { ws2.close(); } catch {} resolve({ error: "timeout" }); }, 8000);
    ws2.addEventListener("open", () => ws2.send(JSON.stringify({ id: 1, method: "Runtime.evaluate", params: { expression, returnByValue: true, awaitPromise: true } })));
    ws2.addEventListener("message", (ev) => { const m = JSON.parse(ev.data); if (m.id === 1) { clearTimeout(timer); try { ws2.close(); } catch {} resolve(m.result && m.result.result ? m.result.result.value : { error: JSON.stringify(m.result || m.error).slice(0, 300) }); } });
    ws2.addEventListener("error", () => { clearTimeout(timer); resolve({ error: "ws error" }); });
  });
  const probeExpr = `(() => {
    const q = (s) => Array.from(document.querySelectorAll(s));
    const b = document.querySelector('[data-agy-ext-btn]');
    const prismEls = q('[id*="prism" i],[class*="prism" i],[id*="obsidian" i],[class*="obsidian" i],[data-prism],[data-obsidian-prism]').length;
    const prismStyles = q('style').filter((s) => /prism|obsidian/i.test((s.id || '') + (s.getAttribute('data-source') || ''))).map((s) => s.id).slice(0, 6);
    const modelBtn = q('button').find((x) => /\\b(medium|high|low|auto|fast|minimal|max|thinking|none|quick|xhigh)\\b\\s*$/i.test((x.textContent || '').trim()));
    const base = { href: location.href.slice(0, 80), title: document.title.slice(0, 60), prismEls, prismStyles, htmlAttrs: Array.from(document.documentElement.attributes).map((a) => a.name).filter((n) => /prism|obsidian|theme/i.test(n)), modelBtn: !!modelBtn };
    if (!b) return { ...base, btn: false };
    const host = b.parentElement, r = b.getBoundingClientRect(), mr = modelBtn ? modelBtn.getBoundingClientRect() : null;
    return { ...base, btn: true, id: b.getAttribute('data-agy-ext-btn'), label: b.textContent, isFirstChild: host.firstElementChild === b, rect: { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height) },
      leftOfModel: mr ? r.right <= mr.left + 1 : null, hostChildren: Array.from(host.children).map((c) => (c.hasAttribute('data-agy-ext-btn') ? '[EXT:' + c.getAttribute('data-agy-ext-btn') + ']' : c.tagName.toLowerCase() + ':' + (c.getAttribute('aria-label') || c.textContent || '').trim().slice(0, 18))) };
  })()`;
  let main = null;
  for (const pg of pages) {
    const v = await evalIn(pg.webSocketDebuggerUrl, probeExpr);
    console.log("   page:", v.href, "btn=", v.btn, "prismEls=", v.prismEls, v.error ? "err=" + v.error : "");
    if (v.btn && !main) main = { pg, v };
  }
  if (!main) {
    check("toolbar button present in a renderer page", false, "no page has [data-agy-ext-btn]");
  } else {
    const v = main.v;
    check("toolbar button present + visible", v.rect.w > 0 && v.rect.h > 0, `${v.label} ${JSON.stringify(v.rect)}`);
    check("button inserted at front of container (new layout)", v.isFirstChild, JSON.stringify(v.hostChildren));
    check("button sits left of model picker", v.leftOfModel !== false, String(v.leftOfModel));
    check("Obsidian Prism injected in same window", v.prismEls > 0 || v.prismStyles.length > 0, `els=${v.prismEls} styles=${JSON.stringify(v.prismStyles)} attrs=${JSON.stringify(v.htmlAttrs)}`);
    if (doClick) {
      const after = await evalIn(main.pg.webSocketDebuggerUrl, `new Promise((res) => { document.querySelector('[data-agy-ext-btn]').click(); setTimeout(() => { const p = document.querySelector('#agy-ext-panel'); if (!p) return res({ panel: false }); const f = p.querySelector('iframe'); const r = p.getBoundingClientRect(); res({ panel: true, head: (p.firstChild && p.firstChild.textContent || '').trim(), iframe: f ? f.src : null, w: Math.round(r.width), h: Math.round(r.height) }); }, 2500); })`);
      check("click -> panel opens with iframe to dashboard", after.panel && /127\.0\.0\.1:(18797|18796)\//.test(after.iframe || ""), JSON.stringify(after));
      const closed = await evalIn(main.pg.webSocketDebuggerUrl, `new Promise((res) => { window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); setTimeout(() => res({ panel: !!document.querySelector('#agy-ext-panel') }), 300); })`);
      check("Escape -> panel closed", closed.panel === false, JSON.stringify(closed));
    }
  }
}

const failed = results.filter((x) => !x.ok).length;
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
