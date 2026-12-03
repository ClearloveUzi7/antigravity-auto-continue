// 验证 MCP 工具在 sidecar 未运行时能自动拉起并返回可用 URL
import { spawn } from "node:child_process";
import path from "node:path";
import os from "node:os";
import fs from "node:fs";
import net from "node:net";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
// 完全隔离：临时数据目录 + 随机空闲的钩子端口，不碰本机真实运行的实例
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "ac-autostart-"));
process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR = tmp;
process.env.AUTO_CONTINUE_HOOK_PORT = String(await new Promise((r) => { const s = net.createServer(); s.listen(0, "127.0.0.1", () => { const p = s.address().port; s.close(() => r(p)); }); }));
const RUNTIME_FILE = path.join(tmp, "plugin_data", "auto-continue", "runtime.json");
let passed = 0, failed = 0;
const check = (name, ok, info = "") => { (ok ? passed++ : failed++); console.log(`${ok ? "PASS" : "FAIL"} ${name}${info ? " — " + info : ""}`); };

// 清掉 runtime.json，模拟「服务未启动」
try { const d = JSON.parse(fs.readFileSync(RUNTIME_FILE, "utf8")); try { process.kill(d.pid); } catch {} } catch {}
try { fs.unlinkSync(RUNTIME_FILE); } catch {}

const mcp = spawn(process.execPath, [path.join(here, "..", "mcp-server.mjs")], { stdio: ["pipe", "pipe", "inherit"] });
const pending = new Map();
let buf = "";
mcp.stdout.on("data", (c) => { buf += c; let i; while ((i = buf.indexOf("\n")) >= 0) { const l = buf.slice(0, i).trim(); buf = buf.slice(i + 1); if (!l) continue; const m = JSON.parse(l); pending.get(m.id)?.(m); pending.delete(m.id); } });
const rpc = (method, params) => new Promise((res) => { const id = Math.random(); pending.set(id, res); mcp.stdin.write(JSON.stringify({ jsonrpc: "2.0", id, method, params }) + "\n"); });

await rpc("initialize", { protocolVersion: "2024-11-05" });
const t0 = Date.now();
const r = await rpc("tools/call", { name: "open_auto_continue_ui", arguments: {} });
const sc = r.result?.structuredContent || {};
check("tools/call alive", sc.alive === true, `${Date.now() - t0}ms url=${sc.url}`);

const html = await (await fetch(sc.url)).text();
check("GET / returns dashboard html", html.includes("<html") && html.includes("Auto"), `len=${html.length}`);
const st = await (await fetch(new URL("/api/state", sc.url))).json();
check("GET /api/state ok", !!st && typeof st === "object", Object.keys(st).join(","));

const res = await rpc("resources/read", { uri: "ui://auto-continue/dashboard.html" });
check("resources/read embeds live url", res.result?.contents?.[0]?.text?.includes(sc.url) === true);
mcp.kill();

const rt = JSON.parse(fs.readFileSync(RUNTIME_FILE, "utf8"));
try { process.kill(rt.pid); } catch {}
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
