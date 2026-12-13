#!/usr/bin/env node
// Restore Antigravity shortcuts to their original arguments (undo install.mjs).
// Leaves config.json and data untouched.
import fs from "node:fs";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(here, "..");
const statePath = path.join(pluginRoot, "runtime", "install-state.json");

const log = (m) => console.log(m);
const runPS = (script) => spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script], { encoding: "utf8" });

if (!fs.existsSync(statePath)) {
  log("No install-state.json found — nothing to restore. (If you patched a launcher manually, remove --remote-debugging-port=0 yourself.)");
  process.exit(0);
}
const state = JSON.parse(fs.readFileSync(statePath, "utf8"));
if (state.platform !== "win32") { log("Non-Windows install: remove the flag from your launcher manually."); process.exit(0); }

for (const item of state.shortcuts || []) {
  const esc = item.path.replace(/'/g, "''");
  const args = (item.args || "").replace(/'/g, "''");
  const save = `$sh=New-Object -ComObject WScript.Shell; $sc=$sh.CreateShortcut('${esc}'); $sc.Arguments='${args}'; $sc.Save(); 'ok'`;
  const r = runPS(save);
  if (r.status === 0) log("[ok] restored: " + item.path);
  else log("[X] failed: " + item.path + " :: " + (r.stderr || ""));
}
log("Done. Restart Antigravity from the shortcut to apply.");
