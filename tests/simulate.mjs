// 模拟 Antigravity 钩子事件，验证 auto-continue 的 Stop / PostInvocation / PreInvocation 决策。
// 用法：node tests/simulate.mjs   （临时 PLUGIN_DATA 与转录文件，结束后清理）
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "auto-continue-sim-"));
const dataDir = path.join(tmp, "data");
const transcript = path.join(tmp, "transcript.jsonl");
// 测试用配置：宽限/冷却归零，避免真实等待
const testCfg = path.join(tmp, "config.json");
fs.writeFileSync(testCfg, JSON.stringify({ graceMs: 0, cooldownMs: 0, pauseWhenOffline: false, maxConsecutive: 3 }));

function run(hook, payload) {
  const r = spawnSync(process.execPath, [path.join(root, "hooks", hook)], {
    input: JSON.stringify({ ...payload, transcriptPath: transcript, conversationId: "sim-conv" }),
    env: { ...process.env, PLUGIN_DATA: dataDir, PLUGIN_ROOT: root, AUTO_CONTINUE_CONFIG: testCfg },
    encoding: "utf8",
    timeout: 30000,
  });
  if (r.status !== 0) throw new Error(`${hook} exit ${r.status}: ${r.stderr}`);
  return JSON.parse(r.stdout.trim() || "{}");
}

function writeTranscript(entries) {
  fs.writeFileSync(transcript, entries.map((e, i) => JSON.stringify({ step_index: i, ...e })).join("\n") + "\n");
}

const plannerText = (content) => ({ type: "PLANNER_RESPONSE", source: "MODEL", status: "DONE", content, thinking: "", tool_calls: [] });
const plannerSilent = () => ({ type: "PLANNER_RESPONSE", source: "MODEL", status: "DONE", content: null, thinking: "only thinking", tool_calls: [] });
const plannerTool = (name, args) => ({ type: "PLANNER_RESPONSE", source: "MODEL", status: "DONE", content: null, thinking: "", tool_calls: [{ name, args }] });
const toolResult = (content) => ({ type: "GENERIC", source: "MODEL", status: "DONE", content });
const user = (content) => ({ type: "USER_INPUT", source: "USER_EXPLICIT", status: "DONE", content });

const results = [];
function check(name, cond, detail = "", full) {
  results.push({ name, ok: !!cond, detail });
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}${detail ? "  -- " + detail : ""}${!cond && full ? "\n      got: " + JSON.stringify(full) : ""}`);
}

// ---------- Stop：临时性错误 → 继续 ----------
writeTranscript([user("fix bug"), plannerTool("run_command", { CommandLine: "npm test" }), toolResult("exit 1"), plannerSilent()]);
let r = run("stop.mjs", { terminationReason: "ERROR", error: "upstream error: 503 Service Unavailable", fullyIdle: true });
check("ERROR 503 → continue", r.decision === "continue", r.reason);

// ---------- Stop：永久性错误 → 跳过 ----------
writeTranscript([user("fix bug"), plannerSilent()]);
r = run("stop.mjs", { terminationReason: "ERROR", error: "401 Unauthorized: invalid api key", fullyIdle: true });
check("ERROR 401 → skip", r.decision === undefined && Object.keys(r).length === 0);

// ---------- Stop：用户取消 → 不处理 ----------
r = run("stop.mjs", { terminationReason: "USER_CANCELED", fullyIdle: true });
check("USER_CANCELED → no action", Object.keys(r).length === 0);

// ---------- Stop：无输出回合 → 继续（计入连续次数） ----------
writeTranscript([user("hello"), plannerSilent()]);
r = run("stop.mjs", { terminationReason: "NO_TOOL_CALL", fullyIdle: true });
check("silent turn → continue", r.decision === "continue", r.reason);
r = run("stop.mjs", { terminationReason: "NO_TOOL_CALL", fullyIdle: true });
r = run("stop.mjs", { terminationReason: "NO_TOOL_CALL", fullyIdle: true });
r = run("stop.mjs", { terminationReason: "NO_TOOL_CALL", fullyIdle: true });
check("silent turn x4 → give up after maxConsecutive=3", Object.keys(r).length === 0);

// ---------- Stop：正常完成（默认仅故障恢复）→ 不续跑 ----------
writeTranscript([user("hello"), plannerText("done, all fixed.")]);
r = run("stop.mjs", { terminationReason: "NO_TOOL_CALL", fullyIdle: true });
check("normal completion (default) → stop", Object.keys(r).length === 0);

// ---------- Stop：自主循环模式 ----------
run("pre-invocation.mjs", { lastUserInput: "/auto-continue loop", initialNumSteps: 1 });
r = run("stop.mjs", { terminationReason: "NO_TOOL_CALL", fullyIdle: true });
check("loop mode: normal completion → continue", r.decision === "continue", r.reason);

// ---------- Stop：完成标记单独一行 → 停止循环 ----------
writeTranscript([user("hello"), plannerText("All done.\n\n<<<TASK COMPLETE>>>\n")]);
// 临时覆盖配置：开启完成标记
const cfgBackup = fs.readFileSync(testCfg, "utf8");
fs.writeFileSync(testCfg, JSON.stringify({ ...JSON.parse(cfgBackup), loopStopMarker: "<<<TASK COMPLETE>>>" }));
r = run("stop.mjs", { terminationReason: "NO_TOOL_CALL", fullyIdle: true });
check("loop mode: stop marker line → stop loop", Object.keys(r).length === 0, "", r);
writeTranscript([user("hello"), plannerText("Mentioning <<<TASK COMPLETE>>> inline is not a marker.")]);
r = run("stop.mjs", { terminationReason: "NO_TOOL_CALL", fullyIdle: true });
check("loop mode: inline marker → still continue", r.decision === "continue");
fs.writeFileSync(testCfg, cfgBackup);

// ---------- Stop：会话关闭 ----------
run("pre-invocation.mjs", { lastUserInput: "/auto-continue off", initialNumSteps: 2 });
writeTranscript([user("hello"), plannerSilent()]);
r = run("stop.mjs", { terminationReason: "NO_TOOL_CALL", fullyIdle: true });
check("session off → no action", Object.keys(r).length === 0);
run("pre-invocation.mjs", { lastUserInput: "/auto-continue on", initialNumSteps: 3 });

// ---------- Stop：幂等护栏 ----------
writeTranscript([user("go"), plannerTool("edit_file", { Path: "a.txt" })]); // 工具调用没有结果
r = run("stop.mjs", { terminationReason: "ERROR", error: "ETIMEDOUT connection timed out", fullyIdle: true });
check("guard: pending tool mentioned", r.decision === "continue" && /可能未完成/.test(r.reason), r.reason);
writeTranscript([user("go"), plannerTool("run_command", { CommandLine: "git push" }), toolResult("pushed to origin")]);
r = run("stop.mjs", { terminationReason: "ERROR", error: "ETIMEDOUT connection timed out", fullyIdle: true });
check("guard: done tool mentioned with result", r.decision === "continue" && /已完成/.test(r.reason) && /pushed to origin/.test(r.reason));

// ---------- Stop：MAX_TOKEN_BUDGET_EXCEEDED → 继续 ----------
r = run("stop.mjs", { terminationReason: "MAX_TOKEN_BUDGET_EXCEEDED", fullyIdle: true });
check("max tokens → continue", r.decision === "continue");

// ---------- PostInvocation：循环守卫 ----------
const loopEntries = [user("go")];
for (let i = 0; i < 5; i++) loopEntries.push(plannerTool("read_file", { Path: "same.txt" }), toolResult("same content"));
writeTranscript(loopEntries);
r = run("post-invocation.mjs", { invocationNum: 6, initialNumSteps: 1 });
const msg = r.injectSteps?.[0]?.systemMessage?.systemMessage || "";
check("loop guard: identical tool x5 → warn", /陷入循环/.test(msg), msg.slice(0, 80));
r = run("post-invocation.mjs", { invocationNum: 7, initialNumSteps: 1 });
check("loop guard: no immediate re-warn", Object.keys(r).length === 0);
const textLoop = [user("go")];
for (let i = 0; i < 4; i++) textLoop.push(plannerText("I will now check the file."));
writeTranscript(textLoop);
r = run("post-invocation.mjs", { invocationNum: 8, initialNumSteps: 1 });
check("loop guard: identical text x4 → warn", /连续 4 次/.test(r.injectSteps?.[0]?.systemMessage?.systemMessage || ""));

// ---------- PreInvocation：普通输入快速路径 / 命令 ----------
r = run("pre-invocation.mjs", { lastUserInput: "please fix the bug", initialNumSteps: 1 });
check("pre-invocation: normal input → {}", Object.keys(r).length === 0);
r = run("pre-invocation.mjs", { lastUserInput: "/auto-continue status", initialNumSteps: 1 });
check("pre-invocation: status command → systemMessage", /自动继续模式现为/.test(r.injectSteps?.[0]?.systemMessage?.systemMessage || ""));
r = run("pre-invocation.mjs", { lastUserInput: "/auto-continue status", initialNumSteps: 1 });
check("pre-invocation: same command deduped", Object.keys(r).length === 0);

// ---------- SessionStart ----------
r = run("session-start.mjs", {});
check("session-start: hint injected", /auto-continue 插件已启用/.test(r.injectSteps?.[0]?.systemMessage?.systemMessage || ""));

fs.rmSync(tmp, { recursive: true, force: true });
const failed = results.filter((x) => !x.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
