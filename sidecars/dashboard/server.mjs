// auto-continue · 控制台 sidecar：本机 HTTP 服务，提供设置页 / 状态页
import fs from "node:fs";
import path from "node:path";
import http from "node:http";
import crypto from "node:crypto";
import os from "node:os";
import { fileURLToPath } from "node:url";
import { PLUGIN_ROOT, DEFAULT_CONFIG, loadConfig, dataDir, loadState, saveState, sessionMode, setSessionMode, log } from "../../lib/engine.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PLUGIN_ID = "auto-continue";
const PORT = parseInt(process.env.ANTIGRAVITY_SIDECAR_WEB_PORT || process.env.PORT || "18796", 10);
const TOKEN = (process.env.ANTIGRAVITY_SIDECAR_UI_TOKEN || process.env.ANTIGRAVITY_SIDECAR_AUTH_TOKEN || process.env.ANTIGRAVITY_SIDECAR_WEB_TOKEN || "").trim();
const CONFIG_FILE = process.env.AUTO_CONTINUE_CONFIG || path.join(PLUGIN_ROOT, "config.json"); // 与 engine.loadConfig 保持一致
const RUNTIME_DIR = path.join(
  process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR || path.join(process.env.USERPROFILE || os.homedir(), ".gemini", "antigravity"),
  "plugin_data", PLUGIN_ID,
);

let actualPort = PORT;

function sendJson(res, status, data) {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(data));
}
function sendHtml(res, html) {
  res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" });
  res.end(html);
}
function localOrigin(req) {
  const o = String(req.headers?.origin || "").trim();
  if (!o || o === "null") return true;
  try { const h = new URL(o).hostname.toLowerCase(); return h === "127.0.0.1" || h === "localhost" || h === "::1"; } catch { return false; }
}
function tokEq(a, b) {
  const x = Buffer.from(String(a || "")), y = Buffer.from(String(b || ""));
  return x.length && x.length === y.length && crypto.timingSafeEqual(x, y);
}
function authed(req, url) {
  if (!localOrigin(req)) return false;
  if (!TOKEN) return true;
  return tokEq(req.headers["x-codeium-sidecar-token"] || req.headers["x-sidecar-token"], TOKEN) || tokEq(url.searchParams.get("token"), TOKEN);
}
function readBody(req, max = 256 * 1024) {
  return new Promise((resolve, reject) => {
    let total = 0; const chunks = [];
    req.on("data", (c) => { total += c.length; if (total > max) { req.destroy(); return reject(new Error("too large")); } chunks.push(c); });
    req.on("end", () => { const s = Buffer.concat(chunks).toString("utf8").trim(); try { resolve(s ? JSON.parse(s) : {}); } catch { reject(new Error("bad json")); } });
    req.on("error", reject);
  });
}

function num(v) { return Number.isFinite(Number(v)) ? Number(v) : undefined; }
function bool(v) { return typeof v === "boolean" ? v : undefined; }

// 只接受已知键，按类型校验
function sanitizeConfig(input) {
  const out = {};
  for (const [k, def] of Object.entries(DEFAULT_CONFIG)) {
    if (!(k in input) || input[k] === undefined || input[k] === null) continue;
    const v = input[k];
    if (typeof def === "boolean") { const b = bool(v); if (b !== undefined) out[k] = b; }
    else if (typeof def === "number") { const n = num(v); if (n !== undefined && n >= 0) out[k] = n; }
    else if (typeof def === "string") out[k] = String(v);
  }
  return out;
}

function saveConfig(patch) {
  let cur = {};
  try { cur = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8")); } catch { /* 新建 */ }
  const before = JSON.stringify(cur);
  const next = { ...cur, ...sanitizeConfig(patch) };
  if (JSON.stringify(next) === before) return { changed: false };
  const bak = CONFIG_FILE + ".bak";
  try { if (fs.existsSync(CONFIG_FILE)) fs.copyFileSync(CONFIG_FILE, bak); } catch { /* ignore */ }
  fs.mkdirSync(path.dirname(CONFIG_FILE), { recursive: true });
  const tmp = CONFIG_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2) + "\n");
  fs.renameSync(tmp, CONFIG_FILE);
  return { changed: true, backup: bak };
}

function readLog(dir, tail = 200) {
  try {
    const lines = fs.readFileSync(path.join(dir, "auto-continue.log"), "utf8").trim().split(/\r?\n/);
    return lines.slice(-tail).reverse();
  } catch { return []; }
}

// 会话标题：Antigravity 自己的 conversation_summaries.db（conversation_id → title）。
// 只读打开；库不存在 / 被锁 / 没有该会话时返回空串，前端回退到短 id。
let summariesDb; // undefined=未初始化, false=不可用, DatabaseSync=可用
async function loadSummariesDb() {
  if (summariesDb !== undefined) return summariesDb;
  try {
    const base = process.env.ANTIGRAVITY_EXECUTABLE_DATA_DIR || path.join(process.env.USERPROFILE || os.homedir(), ".gemini", "antigravity");
    const file = process.env.AUTO_CONTINUE_SUMMARIES_DB || path.join(base, "conversation_summaries.db");
    if (!fs.existsSync(file)) return (summariesDb = false);
    const { DatabaseSync } = await import("node:sqlite");
    summariesDb = new DatabaseSync(file, { readOnly: true });
  } catch { summariesDb = false; }
  return summariesDb;
}
const titleCache = new Map(); // id → { t, ts }
async function titleOf(id) {
  const hit = titleCache.get(id);
  if (hit && Date.now() - hit.ts < 60_000) return hit.t;
  let t = "";
  try {
    const db = await loadSummariesDb();
    if (db) t = db.prepare("SELECT title FROM conversation_summaries WHERE conversation_id = ?").get(id)?.title || "";
  } catch { t = ""; }
  titleCache.set(id, { t, ts: Date.now() });
  return t;
}

async function listSessions(dir, state) {
  const modes = {};
  try {
    for (const f of fs.readdirSync(path.join(dir, "modes"))) {
      try { modes[f.replace(/\.json$/, "")] = JSON.parse(fs.readFileSync(path.join(dir, "modes", f), "utf8")).mode; } catch { /* ignore */ }
    }
  } catch { /* no modes dir yet */ }
  const ids = new Set([...Object.keys(state.conversations || {}), ...Object.keys(modes)]);
  const out = await Promise.all([...ids].map(async (id) => {
    const st = state.conversations?.[id] || {};
    return {
      id, title: await titleOf(id), mode: modes[id] || "default",
      count: st.count || 0, loopCount: st.loopCount || 0,
      lastContinueAt: st.lastContinueAt || 0, loopWarnings: st.loopWarnings || 0,
      history: (st.history || []).slice(-8).reverse(),
    };
  }));
  return out.sort((a, b) => b.lastContinueAt - a.lastContinueAt);
}

async function statePayload() {
  const dir = dataDir();
  const state = loadState(dir);
  return {
    config: loadConfig(), defaults: DEFAULT_CONFIG, configPath: CONFIG_FILE, dataDir: dir,
    stats: state.stats || {}, sessions: await listSessions(dir, state),
    log: readLog(dir),
  };
}

function registerRuntime(port, url) {
  try {
    fs.mkdirSync(RUNTIME_DIR, { recursive: true });
    fs.writeFileSync(path.join(RUNTIME_DIR, "runtime.json"), JSON.stringify({ pluginId: PLUGIN_ID, port, url, pid: process.pid, updatedAt: Date.now() }, null, 2));
  } catch { /* ignore */ }
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://127.0.0.1:${actualPort}`);
  const p = url.pathname;
  try {
    if (p === "/healthz") return sendJson(res, 200, { ok: true, service: "auto-continue-dashboard" });
    if (req.method === "GET" && (p === "/" || p === "/index.html")) {
      return sendHtml(res, fs.readFileSync(path.join(__dirname, "index.html"), "utf8"));
    }
    if (!p.startsWith("/api/")) { res.writeHead(404); return res.end("Not Found"); }
    if (!authed(req, url)) return sendJson(res, 401, { error: "Unauthorized" });
    if (req.method === "GET" && p === "/api/state") return sendJson(res, 200, await statePayload());

    if (req.method === "POST") {
      const body = await readBody(req);
      const dir = dataDir();
      if (p === "/api/config") { const r = saveConfig(body); log(dir, { verbose: true }, `config saved via UI (changed=${r.changed})`); return sendJson(res, 200, { ok: true, ...r, state: await statePayload() }); }
      if (p === "/api/config/reset") {
        const cur = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf8"));
        const keys = Array.isArray(body.keys) ? body.keys : Object.keys(cur);
        for (const k of keys) delete cur[k];
        fs.copyFileSync(CONFIG_FILE, CONFIG_FILE + ".bak");
        fs.writeFileSync(CONFIG_FILE, JSON.stringify(cur, null, 2) + "\n");
        return sendJson(res, 200, { ok: true, state: await statePayload() });
      }
      if (p === "/api/mode") {
        const id = String(body.conversationId || "").replace(/[^\w-]/g, "");
        const mode = ["off", "on", "loop", "default"].includes(body.mode) ? body.mode : "default";
        if (!id) return sendJson(res, 400, { error: "conversationId required" });
        setSessionMode(dir, id, mode === "on" ? "default" : mode);
        log(dir, { verbose: true }, `mode set via UI conv=${id} mode=${mode}`);
        return sendJson(res, 200, { ok: true, state: await statePayload() });
      }
      if (p === "/api/session/reset") {
        const id = String(body.conversationId || "");
        const state = loadState(dir);
        if (state.conversations?.[id]) { state.conversations[id].count = 0; state.conversations[id].loopCount = 0; saveState(dir, state); }
        return sendJson(res, 200, { ok: true, state: await statePayload() });
      }
      if (p === "/api/stats/reset") {
        const state = loadState(dir); state.stats = {}; saveState(dir, state);
        return sendJson(res, 200, { ok: true, state: await statePayload() });
      }
      if (p === "/api/toggle") {
        const cfg = loadConfig(); saveConfig({ enabled: !cfg.enabled });
        log(dir, { verbose: true }, `enabled toggled via UI → ${!cfg.enabled}`);
        return sendJson(res, 200, { ok: true, state: await statePayload() });
      }
      return sendJson(res, 404, { error: "unknown api" });
    }
    sendJson(res, 405, { error: "method not allowed" });
  } catch (e) {
    sendJson(res, 500, { error: String(e && e.message || e) });
  }
});

server.on("error", (err) => {
  if (err.code === "EADDRINUSE" && PORT !== 0) {
    // 固定端口被占（宿主 sidecar 或上次没退干净），退回随机端口
    server.listen(0, "127.0.0.1");
    return;
  }
  console.error(`[auto-continue] dashboard listen error: ${err.message}`);
  process.exit(1);
});
server.listen(PORT, "127.0.0.1", () => {
  const a = server.address();
  if (a && typeof a === "object") actualPort = a.port;
  const url = TOKEN ? `http://127.0.0.1:${actualPort}/?token=${encodeURIComponent(TOKEN)}` : `http://127.0.0.1:${actualPort}/`;
  registerRuntime(actualPort, url);
  console.log(`[auto-continue] dashboard listening on ${actualPort}`);
});
