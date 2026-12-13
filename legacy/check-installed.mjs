// 检查已安装 app.asar 里 dist/preload.js 是否含工具栏按钮块
import fs from "node:fs";
import path from "node:path";
const asar = path.join(process.env.LOCALAPPDATA, "Programs", "antigravity", "resources", "app.asar");
const buf = fs.readFileSync(asar);
const headerSize = buf.readUInt32LE(4);
const jsonLen = buf.readUInt32LE(12);
const header = JSON.parse(buf.slice(16, 16 + jsonLen).toString("utf8"));
const base = 8 + headerSize;
let node = header;
for (const part of "dist/preload.js".split("/")) node = node.files[part];
const src = buf.slice(base + Number(node.offset), base + Number(node.offset) + node.size).toString("utf8");
console.log("asar dist/preload.js size:", src.length);
console.log("has toolbar block:", src.includes(">>> agy-toolbar-buttons (auto-continue) >>>"));
console.log("has AGY_EXT_BUTTONS:", src.includes("AGY_EXT_BUTTONS"));
