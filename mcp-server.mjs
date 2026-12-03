// auto-continue · MCP 服务：提供一个「打开控制台」工具（左侧栏全页嵌入 sidecar 面板）
import { dashboardRuntime as runtime, ensureDashboardAsync } from "./lib/engine.mjs";

const PLUGIN_ID = "auto-continue";
const RESOURCE_URI = `ui://${PLUGIN_ID}/dashboard.html`;

// 控制台服务未运行时自动拉起（共享 engine 里的逻辑），并等它就绪（最多 4s）
async function ensureRuntime() {
  const first = await ensureDashboardAsync(); // 固定端口有人在听就直接可用（工具栏按钮用的也是它）
  if (first.alive) return first;
  const deadline = Date.now() + 4000;
  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, 150));
    const r2 = runtime();
    if (r2.alive) return r2;
  }
  return runtime();
}

const TOOL = {
  name: "open_auto_continue_ui",
  description: "Open the Auto Continue dashboard: auto-resume status, today's stats, per-session mode, retry / autonomous-loop / loop-guard settings. / 打开「Auto Continue 控制台」：查看自动续跑状态、今日统计、各会话模式，并修改重试/自主循环/循环守卫设置。",
  inputSchema: { type: "object", properties: {}, additionalProperties: false },
  annotations: { readOnlyHint: false },
  _meta: { ui: { resourceUri: RESOURCE_URI, visibility: ["app", "model"] } },
};

function frameHtml(rt) {
  const url = rt.url || "";
  return `<!doctype html><html><head><meta charset="utf-8"><title>Auto Continue 控制台</title>
<style>html,body{margin:0;height:100%;background:#0f1320;color:#e6ecf8;font-family:system-ui,"Microsoft YaHei",sans-serif}
#f{width:100%;height:100%;border:0;display:block}#e{display:${url ? "none" : "flex"};height:100%;align-items:center;justify-content:center;padding:24px;text-align:center}</style></head>
<body><iframe id="f" src="${url}" ${url ? "" : "hidden"}></iframe><div id="e"><b>Dashboard service is not running.</b><br/>Open the <b>Auto Continue</b> panel once from the "+" menu at the top right of the conversation, then retry.<br/><br/><b>控制台服务尚未启动。</b><br/>请在会话右上角「+」菜单打开一次 <b>Auto Continue</b> 面板，再重试本工具。</div></body></html>`;
}

function send(id, result) {
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, result }) + "\n");
  inflight--;
  if (exiting && inflight === 0) process.exit(0);
}
let inflight = 0, exiting = false;
function fail(id, code, msg) {
  process.stdout.write(JSON.stringify({ jsonrpc: "2.0", id, error: { code, message: msg } }) + "\n");
  inflight--;
  if (exiting && inflight === 0) process.exit(0);
}

let buf = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (c) => {
  buf += c;
  let i;
  while ((i = buf.indexOf("\n")) >= 0) {
    const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
    if (!line) continue;
    let req; try { req = JSON.parse(line); } catch { continue; }
    const { id, method, params } = req;
    if (id === undefined || id === null) continue;
    inflight++;
    try {
      switch (method) {
        case "initialize": send(id, { protocolVersion: params?.protocolVersion || "2024-11-05", capabilities: { tools: {}, resources: {} }, serverInfo: { name: PLUGIN_ID, version: "0.3.1" } }); break;
        case "ping": send(id, {}); break;
        case "tools/list": send(id, { tools: [TOOL] }); break;
        case "resources/list": send(id, { resources: [{ uri: RESOURCE_URI, name: "Auto Continue Console", description: "Full-page embedded Auto Continue dashboard / 全页嵌入 Auto Continue 控制台", mimeType: "text/html;profile=mcp-app", _meta: { ui: { prefersBorder: false } } }] }); break;
        case "resources/read":
          if (params?.uri === RESOURCE_URI) ensureRuntime().then((rt) => send(id, { contents: [{ uri: RESOURCE_URI, mimeType: "text/html;profile=mcp-app", text: frameHtml(rt) }] }));
          else fail(id, -32602, `Unknown resource: ${params?.uri}`);
          break;
        case "tools/call": {
          if (params?.name !== TOOL.name) { fail(id, -32602, `Unknown tool: ${params?.name}`); break; }
          ensureRuntime().then((rt) => send(id, {
            content: [{ type: "text", text: rt.alive ? `Opened the Auto Continue dashboard (${rt.url}). / 已打开「Auto Continue 控制台」（${rt.url}）。` : "Dashboard service failed to start. Open the Auto Continue panel from the + menu manually. / 控制台服务启动失败：请手动在会话「+」菜单打开 Auto Continue 面板。" }],
            structuredContent: { pluginId: PLUGIN_ID, url: rt.url, port: rt.port, alive: rt.alive },
            isError: !rt.alive,
          }));
          break;
        }
        default: fail(id, -32601, `Method not found: ${method}`);
      }
    } catch (e) { fail(id, -32603, "Internal error", String(e)); }
  }
});
process.stdin.on("end", () => { if (inflight === 0) process.exit(0); else exiting = true; });
