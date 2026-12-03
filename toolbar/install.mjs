// 把 toolbar/preload-buttons.js 拼进 azure-orbit 的 customPreload.js（幂等；放在 sourceMappingURL 之前）
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const block = fs.readFileSync(path.join(here, "..", "toolbar", "preload-buttons.js"), "utf8").replace(/\r?\n/g, "\n");
const target = path.join(os.homedir(), ".gemini", "config", "plugins", "azure-orbit", "runtime", "dist", "customPreload.js");
const MARK_S = "/* >>> agy-toolbar-buttons (auto-continue) >>> */";
const MARK_E = "/* <<< agy-toolbar-buttons <<< */";

let src = fs.readFileSync(target, "utf8");
const crlf = src.includes("\r\n");
src = src.replace(/\r\n/g, "\n");
// 去掉旧块
const s = src.indexOf(MARK_S), e = src.indexOf(MARK_E);
if (s >= 0 && e > s) src = src.slice(0, s) + src.slice(e + MARK_E.length).replace(/^\n+/, "");
const chunk = `${MARK_S}\n${block.replace(/\n$/, "")}\n${MARK_E}\n`;
const mapIdx = src.lastIndexOf("//# sourceMappingURL=");
src = mapIdx >= 0 ? src.slice(0, mapIdx) + chunk + src.slice(mapIdx) : src + "\n" + chunk;
fs.writeFileSync(target, crlf ? src.replace(/\n/g, "\r\n") : src, "utf8");
// 校验：拼接后的文件必须能被解析
const check = spawnSync(process.execPath, ["--check", target], { encoding: "utf8" });
if (check.status !== 0) {
  fs.copyFileSync(target + ".bak-auto-continue", target);
  console.error("SYNTAX ERROR after splice, restored backup:\n" + check.stderr);
  process.exit(1);
}
console.log(`spliced ${block.length} chars into ${target} (crlf=${crlf}, blocks=${src.split(MARK_S).length - 1})`);
