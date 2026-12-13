#!/usr/bin/env node
// Diagnose the auto-confirm stack: CDP reachability, responder status, projects, config.
// Read-only: never mutates Antigravity or config.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readPort, devToolsPortPath, findChatPage, CdpSession, STATUS_EXPR, PROBE_EXPR } from "../lib/cdp.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(here, "..");
let failures = 0;
const ok = (m) => console.log("  [PASS] " + m);
const bad = (m) => { failures++; console.log("  [FAIL] " + m); };
const info = (m) => console.log("  [info] " + m);

(async () => {
  console.log("== Auto Continue · doctor ==");

  // config summary
  try {
    const cfgPath = path.join(pluginRoot, "config.json");
    const cfg = JSON.parse(fs.readFileSync(cfgPath, "utf8"));
    const tools = Array.isArray(cfg.autoConfirmTools) ? cfg.autoConfirmTools : String(cfg.autoConfirmTools || "").split(/[\r\n,]+/).map((s) => s.trim()).filter(Boolean);
    info("autoConfirm=" + (cfg.autoConfirm !== false) + " masterEnabled=" + (cfg.enabled !== false));
    info("mode=" + (cfg.autoConfirmMode === "all" ? "all (所有项目区)" : "selected (仅勾选项目)") + " projects=" + JSON.stringify(cfg.autoConfirmProjects || []));
    info("tools(" + tools.length + ")=" + tools.join(","));
  } catch (e) { info("config.json unreadable: " + (e && e.message || e)); }

  // port
  const port = readPort();
  if (!port) { bad("DevToolsActivePort not found (" + devToolsPortPath() + ") — install.mjs not applied or Antigravity not restarted from the patched shortcut"); return finish(); }
  ok("DevToolsActivePort → port " + port);

  // page
  let page;
  try { page = await findChatPage(port); } catch (e) { bad("CDP http error: " + (e && e.message || e)); return finish(); }
  if (!page) { bad("no chat page target (open a conversation first)"); return finish(); }
  ok("chat page: " + page.url.slice(0, 70));

  // connect + read status
  let sess;
  try { sess = await new CdpSession(page).connect(); } catch (e) { bad("CDP connect failed: " + (e && e.message || e)); return finish(); }
  try {
    const st = await sess.evaluate(STATUS_EXPR);
    if (!st) bad("responder (window.__agyAcMw) not present — is the dashboard sidecar running? open the console panel or send a message to auto-start it");
    else {
      const s = JSON.parse(st);
      ok("responder installed: v=" + s.v + " ok=" + s.ok + " approved=" + s.stats.approved + " errors=" + s.stats.errors);
      if (!s.ok) info("ok=false means store/service not located yet (page may still be loading)");
    }
    const probe = JSON.parse((await sess.evaluate(PROBE_EXPR)) || "{}");
    info("sessions=" + (probe.totalSessions || 0) + " pendingCards=" + ((probe.pending || []).length));
    info("projects: " + (probe.realProjects || []).map((p) => p.name).join(", "));
  } catch (e) { bad("evaluate failed: " + (e && e.message || e)); }
  finally { sess.close(); }
  return finish();
})().catch((e) => { console.error("doctor crashed:", e && e.message || e); process.exit(2); });

function finish() {
  console.log("\n" + (failures === 0 ? "RESULT: PASS ✅" : "RESULT: " + failures + " FAIL ❌"));
  process.exit(failures === 0 ? 0 : 1);
}
