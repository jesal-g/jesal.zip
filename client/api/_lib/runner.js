// Runs one program on Compiler Explorer (godbolt.org): free, no account or key.
// API: https://github.com/compiler-explorer/compiler-explorer/blob/main/docs/API.md
// It stops a program after about 20 seconds. This is the only file that knows about the
// service, so switching to another one (Judge0, Vercel Sandbox) means changing only this file.
const HOST = "https://godbolt.org";

// Same C++ flags as drills/run.sh
const TARGETS = {
  cpp: {
    compiler: "g142",
    lang: "c++",
    flags: "-std=c++17 -Wall -Wextra -Werror -g -fsanitize=address,undefined -pthread",
  },
  python: { compiler: "python313", lang: "python", flags: "" },
};
export const RUN_LANGS = Object.keys(TARGETS);

const RERUN = 2; // Compiler Explorer's BypassCache.Execution: run again even if nothing changed

// eslint-disable-next-line no-control-regex
const ANSI = /\x1b\[[0-9;]*[A-Za-z]|\x1b\]8;;.*?(?:\x07|\x1b\\)/g;
const join = (lines) => (lines || []).map((l) => l.text ?? "").join("\n").replace(ANSI, "");

export class RunnerError extends Error {}

// -> {compiled, compileOutput, stdout, stderr, code, timedOut}
// Throws RunnerError if the service is down or answers with something unexpected.
export async function runProgram({ lang, source, fresh = true, timeoutMs = 50_000 }) {
  const t = TARGETS[lang];
  let res;
  try {
    res = await fetch(`${HOST}/api/compiler/${t.compiler}/compile`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json", "User-Agent": "jesal.zip-tracker" },
      signal: AbortSignal.timeout(timeoutMs),
      body: JSON.stringify({
        source,
        compiler: t.compiler,
        lang: t.lang,
        allowStoreCodeDebug: false,
        bypassCache: fresh ? RERUN : 0,
        options: {
          userArguments: t.flags,
          executeParameters: { args: [], stdin: "" },
          compilerOptions: { executorRequest: true },
          filters: { execute: true },
          tools: [],
          libraries: [],
        },
      }),
    });
  } catch (e) {
    throw new RunnerError(e.name === "TimeoutError" ? "The code runner took too long." : "Couldn't reach the code runner.");
  }
  if (!res.ok) throw new RunnerError(`The code runner answered ${res.status}.`);
  const d = await res.json().catch(() => null);
  if (!d || typeof d !== "object") throw new RunnerError("The code runner sent an answer this page can't read.");

  if (!d.didExecute) {
    const b = d.buildResult || {};
    const compileOutput = [join(b.stdout), join(b.stderr)].filter(Boolean).join("\n");
    if (!b.code || !compileOutput) throw new RunnerError("The code runner couldn't run this. Try again.");
    return { compiled: false, compileOutput, stdout: "", stderr: "", code: b.code, timedOut: Boolean(b.timedOut) };
  }
  return {
    compiled: true,
    compileOutput: "",
    stdout: join(d.stdout),
    stderr: join(d.stderr),
    code: Number(d.code),
    timedOut: Boolean(d.timedOut),
  };
}
