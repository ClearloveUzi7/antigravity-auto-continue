// 控制台 API + MCP 冒烟测试：node tests/dashboard.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const cfgFile = path.join(root, "config.json");
const cfgBackup = fs.readFileSync(cfgFile, "utf8");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ac-dash-"));
const PORT = 18799;
const base = `http://127.0.0.1:${PORT}`;
let pass = 0, fail = 0;
const check = (n, c, d = "") => { (c ? pass++ : fail++); console.log(`${c ? "PASS" : "FAIL"}  ${n}${d ? "  -- " + d : ""}`); };
const j = async (p, body) => { const r = await fetch(base + p, body ? { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}); return r.json(); };

fs.mkdirSync(path.join(tmp, "modes"));
fs.writeFileSync(path.join(tmp, "modes", "convA.json"), JSON.stringify({ mode: "loop" }));
fs.writeFileSync(path.join(tmp, "state.json"), JSON.stringify({ conversations: { convA: { count: 2, loopCount: 1, lastContinueAt: 1733000000000, history: [{ t: 1733000000000, event: "continue", detail: "error" }] } }, stats: { day: new Date().toISOString().slice(0, 10), errorRetries: 2 } }));
fs.writeFileSync(path.join(tmp, "auto-continue.log"), "2026-12-03T14:00:00Z [auto-continue] continue conv=convA kind=error");

const srv = spawn(process.execPath, [path.join(root, "sidecars", "dashboard", "server.mjs")], {
  env: { ...process.env, PLUGIN_DATA: tmp, ANTIGRAVITY_EXECUTABLE_DATA_DIR: tmp, ANTIGRAVITY_SIDECAR_WEB_PORT: String(PORT), PLUGIN_ROOT: root },
  stdio: ["ignore", "pipe", "pipe"],
});
srv.stderr.on("data", (d) => process.stdout.write("[srv err] " + d));
await new Promise((r) => setTimeout(r, 1500));

try {
  const h = await j("/healthz"); check("healthz", h.ok === true);
  const s = await j("/api/state");
  check("state: sessions/mode/stats/log", s.sessions.length === 1 && s.sessions[0].mode === "loop" && s.stats.errorRetries === 2 && s.log.length === 1 && s.config.enabled === true);
  const idx = await (await fetch(base + "/")).text();
  check("index.html served", idx.includes("AGY-Auto-Continue 控制台") && idx.includes("/api/config"));
  const c = await j("/api/config", { loopStopMarker: "<<<TASK COMPLETE>>>", maxConsecutive: 5, enabled: "garbage" });
  check("config: typed save, invalid ignored", c.changed === true && c.state.config.loopStopMarker === "<<<TASK COMPLETE>>>" && c.state.config.maxConsecutive === 5 && c.state.config.enabled === true);
  const disk = JSON.parse(fs.readFileSync(cfgFile, "utf8"));
  check("config persisted to disk", disk.loopStopMarker === "<<<TASK COMPLETE>>>" && fs.existsSync(cfgFile + ".bak"));
  const m = await j("/api/mode", { conversationId: "convA", mode: "off" });
  check("mode set", m.state.sessions[0].mode === "off");
  const rs = await j("/api/session/reset", { conversationId: "convA" });
  check("session reset", rs.state.sessions[0].count === 0);
  const t1 = await j("/api/toggle", {}); const t2 = await j("/api/toggle", {});
  check("toggle enabled", t1.state.config.enabled === false && t2.state.config.enabled === true);
  const r = await j("/api/config/reset", { keys: ["loopStopMarker"] });
  check("reset keys", r.state.config.loopStopMarker === "" && r.state.config.maxConsecutive === 5);
  const st = await j("/api/stats/reset", {});
  check("stats reset", Object.keys(st.state.stats).length === 0);
  check("runtime.json written", fs.existsSync(path.join(tmp, "plugin_data", "auto-continue", "runtime.json")));
  const unauth = await fetch(base + "/api/state", { headers: { Origin: "https://evil.example" } });
  check("foreign origin → 401", unauth.status === 401);
} catch (e) { check("no exception", false, String(e)); } finally {
  srv.kill();
  fs.writeFileSync(cfgFile, cfgBackup);
  try { fs.unlinkSync(cfgFile + ".bak"); } catch {}
  fs.rmSync(tmp, { recursive: true, force: true });
}

// MCP
const lines = [
  { jsonrpc: "2.0", id: 1, method: "tools/list" },
  { jsonrpc: "2.0", id: 2, method: "resources/read", params: { uri: "ui://auto-continue/dashboard.html" } },
  { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "open_auto_continue_ui", arguments: {} } },
].map((o) => JSON.stringify(o)).join("\n") + "\n";
// MCP（用新的 tmp2：第一个 tmp 已被清理，避免 runtime.json 路径冲突）
const tmp2 = fs.mkdtempSync(path.join(os.tmpdir(), "ac-dash2-"));
// 钩子固定端口用随机空闲端口隔离，避免误连到本机真实运行的 18797 实例
const HOOK_PORT = await new Promise((r) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); });
const mcp = spawnSync(process.execPath, [path.join(root, "mcp-server.mjs")], { input: lines, encoding: "utf8", env: { ...process.env, ANTIGRAVITY_EXECUTABLE_DATA_DIR: tmp2, AUTO_CONTINUE_CONFIG: path.join(tmp2, "config.json"), AUTO_CONTINUE_HOOK_PORT: String(HOOK_PORT) }, timeout: 15000 });
const out = mcp.stdout.trim().split("\n").map((l) => JSON.parse(l));
check("mcp tools/list", out[0].result.tools[0].name === "open_auto_continue_ui" && out[0].result.tools[0]._meta.ui.resourceUri === "ui://auto-continue/dashboard.html");
// v0.2.1+: MCP 工具会自动拉起控制台，所以 resources/read 应嵌入实时 URL（而不是"尚未启动"提示）
const rtUrl = out[1].result.contents[0].text.match(/src="(http:\/\/127\.0\.0\.1:\d+\/[^"]*)"/)?.[1];
check("mcp resources/read → html with live url", out[1].result.contents[0].mimeType === "text/html;profile=mcp-app" && !!rtUrl, rtUrl || "");
check("mcp tools/call → alive", out[2].result.structuredContent.alive === true && !!out[2].result.structuredContent.url);
try { const d = JSON.parse(fs.readFileSync(path.join(tmp2, "plugin_data", "auto-continue", "runtime.json"), "utf8")); process.kill(d.pid); } catch {}
fs.rmSync(tmp2, { recursive: true, force: true });

console.log(`\n${pass}/${pass + fail} passed`);
process.exit(fail ? 1 : 0);
