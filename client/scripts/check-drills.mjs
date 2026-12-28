// Checks every drill in drills/: the file fits the format, and its answer passes its tests.
//   npm run test:drills              runs the answers here (needs g++ and python3)
//   npm run test:drills -- --site    runs them on the site's code runner
//   npm run test:drills -- cpp/12    only drills whose path starts with this
// `npm run build` uses --build: a broken drill stops the deploy, but if the code runner is
// down it only prints a warning.
import { spawnSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { RunnerError, runProgram } from "../api/_lib/runner.js";
import { validId } from "../api/_lib/records.js";
import { buildSource, byNumber, parseDrill, summarize } from "../src/tracker/drills/parse.js";

const args = process.argv.slice(2);
const build = args.includes("--build");
const site = build || args.includes("--site");
const only = args.find((a) => !a.startsWith("--")) || "";
const dir = fileURLToPath(new URL("../drills/", import.meta.url));

const problems = [];
const drills = [];
for (const lang of ["cpp", "python"]) {
  for (const file of readdirSync(join(dir, lang)).filter((f) => !f.startsWith("."))) {
    const path = `${lang}/${file}`;
    if (!path.startsWith(only)) continue;
    try {
      const d = parseDrill(path, readFileSync(join(dir, path), "utf8"));
      const same = drills.find((o) => o.id === d.id || o.num === d.num);
      if (!validId(d.id)) throw new Error(`${path}: "${d.id}" isn't a valid id. Use letters, digits and _ in the file name`);
      if (same) throw new Error(`${path}: same name or number as ${same.path}`);
      if (!d.answer) throw new Error(`${path}: no answer. Put a working one under WRITE YOUR CODE HERE; the site hides it`);
      drills.push({ ...d, path });
    } catch (e) {
      problems.push(e.message);
    }
  }
}
drills.sort(byNumber);

const FLAGS = "-std=c++17 -Wall -Wextra -Werror -g -fsanitize=address,undefined -pthread".split(" ");
function runHere(drill, source) {
  const tmp = mkdtempSync(join(tmpdir(), "drill-"));
  try {
    const file = join(tmp, drill.lang === "cpp" ? "example.cpp" : "example.py");
    writeFileSync(file, source);
    let cmd = ["python3", file];
    if (drill.lang === "cpp") {
      const c = spawnSync("g++", [...FLAGS, file, "-o", join(tmp, "a.out")], { encoding: "utf8" });
      if (c.error) throw new Error("g++ isn't installed. Use --site to run on the site's code runner instead.");
      if (c.status !== 0) return { compiled: false, compileOutput: c.stderr, stdout: "", stderr: "", code: 1 };
      cmd = [join(tmp, "a.out")];
    }
    const r = spawnSync(cmd[0], cmd.slice(1), { encoding: "utf8", timeout: 20_000 });
    return { compiled: true, compileOutput: "", stdout: r.stdout, stderr: r.stderr, code: r.status ?? 137, timedOut: r.error?.code === "ETIMEDOUT" };
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

let runnerDown = "";
async function check(drill) {
  if (runnerDown) return;
  const source = buildSource(drill, drill.answer);
  let r;
  try {
    r = site ? await runProgram({ lang: drill.lang, source, fresh: !build }) : runHere(drill, source);
  } catch (e) {
    if (!(e instanceof RunnerError)) throw e;
    runnerDown = e.message;
    return;
  }
  const s = summarize(drill, drill.answer, r);
  // An empty editor must not pass, or the tests check nothing
  if (!site && summarize(drill, "", runHere(drill, buildSource(drill, ""))).status === "passed") {
    problems.push(`${drill.path}: the tests pass with no code`);
  } else if (s.status === "passed") console.log(`ok   ${drill.num.padEnd(4)} ${drill.id}: ${s.tests.length} tests`);
  else problems.push(`${drill.path}: the answer fails its tests. ${s.message}\n${s.output}\n${s.tests.filter((t) => t.result !== "PASS").map((t) => `  ${t.result} ${t.name}`).join("\n")}`);
}

// A few at a time, to go easy on a free service
const queue = [...drills];
await Promise.all(Array.from({ length: site ? 3 : 1 }, async () => {
  while (queue.length) await check(queue.shift());
}));

if (problems.length) {
  console.error(`\n${problems.map((p) => `BAD  ${p}`).join("\n")}\n`);
  process.exit(1);
}
if (runnerDown) {
  console.warn(`warning: answers not checked. ${runnerDown}`);
  if (!build) process.exit(1);
}
console.log(`${drills.length} drills fit the format${runnerDown ? "" : " and every answer passes"}.`);
