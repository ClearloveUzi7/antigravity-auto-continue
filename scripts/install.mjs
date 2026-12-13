#!/usr/bin/env node
// Cross-platform installer for the "auto-confirm" feature.
// Makes Antigravity launch with --remote-debugging-port=0 so the dashboard sidecar
// can attach over CDP and inject the main-world responder. NO app.asar changes.
// Windows-first; macOS/Linux print guidance. Idempotent. Reversible via uninstall.mjs.
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const pluginRoot = path.resolve(here, "..");
const runtimeDir = path.join(pluginRoot, "runtime");
const FLAG = "--remote-debugging-port=0";
const statePath = path.join(runtimeDir, "install-state.json");

const log = (m) => console.log(m);
const ensureDir = (d) => fs.mkdirSync(d, { recursive: true });
const runPS = (script) => spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-Command", script], { encoding: "utf8" });

function ensureConfig() {
  const cfgPath = path.join(pluginRoot, "config.json");
  if (fs.existsSync(cfgPath)) { log("[ok] config.json exists"); return; }
  const example = path.join(pluginRoot, "config.example.json");
  if (fs.existsSync(example)) { fs.copyFileSync(example, cfgPath); log("[ok] created config.json from example"); }
  else log("[!] no config.json / example — plugin falls back to built-in defaults");
}

function installWindows() {
  const home = os.homedir();
  const dirs = [
    path.join(process.env.APPDATA || "", "Microsoft", "Windows", "Start Menu", "Programs"),
    path.join(home, "Desktop"),
    path.join(process.env.ProgramData || "", "Microsoft", "Windows", "Start Menu", "Programs"),
  ].filter(Boolean);
  const dirList = dirs.map((d) => `'${d.replace(/'/g, "''")}'`).join(",");
  const scan = `
$dirs=@(${dirList}); $found=@();
foreach($d in $dirs){ if(Test-Path $d){ Get-ChildItem -Path $d -Recurse -Filter *.lnk -ErrorAction SilentlyContinue | ForEach-Object { $found += $_.FullName } } }
$sh=New-Object -ComObject WScript.Shell; $out=@();
foreach($p in $found){ try{ $sc=$sh.CreateShortcut($p); if($sc.TargetPath -and ($sc.TargetPath -like '*ntigravity.exe')){ $out += [pscustomobject]@{ path=$p; target=$sc.TargetPath; args=$sc.Arguments } } }catch{} }
$out | ConvertTo-Json -Compress
`;
  const r = runPS(scan);
  if (r.status !== 0) { log("[X] failed to enumerate shortcuts: " + (r.stderr || "")); return false; }
  let list = [];
  try { list = JSON.parse(r.stdout || "[]"); } catch (e) { list = []; }
  if (!Array.isArray(list)) list = [list];
  if (!list.length) { log("[!] No Antigravity .lnk shortcut found. Append " + FLAG + " to your launcher manually."); return false; }
  ensureDir(runtimeDir);
  const backup = [];
  let patched = 0;
  for (const item of list) {
    backup.push({ path: item.path, args: item.args || "" });
    if ((item.args || "").indexOf("--remote-debugging-port") >= 0) { log("[ok] already has flag: " + item.path); patched++; continue; }
    const esc = item.path.replace(/'/g, "''");
    const newArgs = ((item.args || "") ? item.args + " " : "") + FLAG;
    const save = `$sh=New-Object -ComObject WScript.Shell; $sc=$sh.CreateShortcut('${esc}'); $sc.Arguments='${newArgs.replace(/'/g, "''")}'; $sc.Save(); 'ok'`;
    const r2 = runPS(save);
    if (r2.status === 0) { log("[ok] patched: " + item.path); patched++; }
    else log("[X] failed: " + item.path + " :: " + (r2.stderr || ""));
  }
  fs.writeFileSync(statePath, JSON.stringify({ platform: "win32", flag: FLAG, shortcuts: backup, ts: Date.now() }, null, 2));
  log("[ok] backup saved: " + statePath);
  return patched > 0;
}

function main() {
  log("== Auto Continue · install ==");
  ensureConfig();
  if (process.platform === "win32") {
    log("Patching Windows shortcuts to add " + FLAG + " ...");
    installWindows();
    log("\nNext: fully QUIT Antigravity, then reopen it FROM THE SHORTCUT (start menu / desktop).");
  } else if (process.platform === "darwin") {
    log("macOS: launch Antigravity with the debug flag, e.g.:");
    log("  /Applications/Antigravity.app/Contents/MacOS/Antigravity " + FLAG);
    log("Then restart Antigravity.");
  } else {
    log("Linux: launch Antigravity with an extra argument: " + FLAG);
    log("e.g. edit your .desktop Exec line to append " + FLAG);
  }
  log("\nAfter restart, run: node scripts/doctor.mjs");
}
main();
