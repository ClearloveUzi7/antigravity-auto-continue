// Checks that every user-visible Chinese string in the dashboard has an English translation.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
const html = readFileSync(new URL("../sidecars/dashboard/index.html", import.meta.url), "utf8");
const [head, script] = html.split("<script>");
const EN = new Set(Object.keys(new Function("return " + script.match(/const EN = (\{[\s\S]*?\n\});/)[1])()));
const cjk = /[\u4e00-\u9fff]/;
const staticText = head.replace(/<style[\s\S]*?<\/style>/, "").replace(/<[^>]+>/g, "\n").split("\n").map((s) => s.trim()).filter((s) => cjk.test(s));
const dyn = [...script.slice(script.indexOf("const TIME_FMT")).matchAll(/t\("([^"]+)"\)/g)].map((m) => m[1])
  .concat([...script.matchAll(/^(?:default|off|loop): "([^"]+)"/gm)].map((m) => m[1]))
  .concat([...script.matchAll(/: "([^"]+)"\s*};?$/gm)].map((m) => m[1]).filter(cjk.test.bind(cjk)))
  .concat([...script.matchAll(/\[s\.\w+, "([^"]+)"\]/g)].map((m) => m[1]));
const miss = [...staticText, ...dyn].filter((s) => !EN.has(s));
// Runtime code after the dictionary must not contain bare Chinese literals (only t("...") calls); comments are fine.
const body = script.slice(script.indexOf("const TIME_FMT")).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "").replace(/t\("[^"]*"\)/g, "").replace(/\[s\.\w+, "[^"]*"\]/g, "");
const bare = [...body.matchAll(/"[^"\n]*[\u4e00-\u9fff][^"\n]*"|`[^`\n]*[\u4e00-\u9fff][^`\n]*`/g)].map((m) => m[0].slice(0, 80));
const stale = [...script.matchAll(/\b\w+_ZH\b/g)].map((m) => m[0]);
for (const m of bare) console.log("BARE (not wrapped in t()):", m);
for (const m of stale) console.log("STALE reference:", m);
console.log(`dict=${EN.size} static=${staticText.length} dynamic=${dyn.length} missing=${miss.length} bare=${bare.length} stale=${stale.length}`);
for (const m of miss) console.log("MISSING:", m);
process.exit(miss.length || bare.length || stale.length ? 1 : 0);
