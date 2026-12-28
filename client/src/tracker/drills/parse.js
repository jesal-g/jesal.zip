// Splits one drill file (client/drills/<cpp|python>/*) into question, hints, given code,
// answer and tests, and puts your code back together with the tests to run it.
// Used by the site and by scripts/check-drills.mjs. The format is in client/drills/README.md.

const LANGS = {
  cpp: { ext: "cpp", prefix: "cpp", label: "C++", editor: "your_code.cpp" },
  python: { ext: "py", prefix: "py", label: "Python", editor: "your_code.py" },
};

const TITLE = /^Drill (\w+): (.+?)\s+\((\d+) min\)$/;
const CODE = /^(?:\/\/|#) =+ WRITE YOUR CODE HERE =+$/;
const TESTS = /^(?:\/\/|#) =+ TESTS\b.*=+$/;
const GIVEN = /^(?:\/\/|#) -+ given -+$/;

const trimBlank = (lines) => {
  const a = [...lines];
  while (a.length && !a[0].trim()) a.shift();
  while (a.length && !a.at(-1).trim()) a.pop();
  return a;
};

// path: "cpp/01_log_line.cpp". Throws with a clear message if the file doesn't fit the format.
export function parseDrill(path, source) {
  const m = /(?:^|\/)(cpp|python)\/([^/]+)\.(cpp|py)$/.exec(path);
  if (!m || LANGS[m[1]].ext !== m[3]) throw new Error(`${path}: put C++ drills in cpp/*.cpp and Python drills in python/*.py`);
  const lang = m[1];
  const bad = (msg) => new Error(`${lang}/${m[2]}.${m[3]}: ${msg}`);
  const lines = source.replace(/\r\n/g, "\n").split("\n");
  const codeAt = lines.findIndex((l) => CODE.test(l));
  const testsAt = lines.findIndex((l) => TESTS.test(l));
  if (codeAt < 0) throw bad("missing the WRITE YOUR CODE HERE line");
  if (testsAt < codeAt) throw bad("missing the TESTS line after WRITE YOUR CODE HERE");

  // Header: the comment block (C++) or docstring (Python) at the top
  let end;
  let header;
  if (lang === "cpp") {
    end = lines.findIndex((l) => !l.startsWith("//"));
    header = lines.slice(0, end).map((l) => l.replace(/^\/\/ ?/, ""));
  } else {
    if (!lines[0].startsWith('"""')) throw bad('start the file with a """ header');
    end = lines.findIndex((l, i) => i > 0 && l.trim() === '"""');
    if (end < 0 || end > codeAt) throw bad('close the header with """ on its own line');
    header = [lines[0].slice(3), ...lines.slice(1, end)];
    end += 1;
  }
  const title = TITLE.exec(header[0].trim());
  if (!title) throw bad('first line must look like "Drill C1: Variadic join: log_line  (10 min)"');

  const question = [];
  const hints = [];
  for (const line of header.slice(1)) {
    if (/^\s*(Write your own (#includes|imports)|Run:)/.test(line)) break; // same on every drill
    const hint = /^\s*Hint \d+:\s*(.+)$/.exec(line);
    if (hint) hints.push(hint[1].trim());
    else if (hints.length && line.trim()) hints[hints.length - 1] += ` ${line.trim()}`;
    else if (!hints.length) question.push(line);
  }
  const text = trimBlank(question).map((l) => l.trim());
  if (!text.length) throw bad("the header has no question");

  const given = trimBlank(lines.slice(end, codeAt)).filter((l) => !GIVEN.test(l));
  // The number in the file name only sets the order; the id stays the same if you renumber
  const name = m[2].replace(/^[a-z]?\d+_/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-");
  return {
    id: `${LANGS[lang].prefix}-${name}`,
    site: "drill",
    lang,
    langLabel: LANGS[lang].label,
    file: LANGS[lang].editor,
    num: title[1],
    title: title[2],
    minutes: Number(title[3]),
    question: text,
    hints,
    given: trimBlank(given).join("\n"),
    answer: trimBlank(lines.slice(codeAt + 1, testsAt)).join("\n"),
    tests: trimBlank(lines.slice(testsAt + 1)).join("\n"),
  };
}

// C1, C2, ... C10, then P1, ...
export const byNumber = (a, b) => a.num.localeCompare(b.num, undefined, { numeric: true });

const end = (s) => (!s || s.endsWith("\n") ? s : `${s}\n`);

// Print each PASS/FAIL right away, so the ones before a crash are not lost
const SHOW_AT_ONCE = `#line 1 "setup.cpp"
#include <iostream>
[[maybe_unused]] static const bool show_at_once = (std::cout << std::unitbuf, true);
`;

// The full program: given code, your code, tests. In C++, #line makes the compiler count
// lines from the top of the editor, so "your_code.cpp:12" is line 12 on the screen.
export function buildSource(drill, code) {
  if (drill.lang === "cpp") {
    const given = drill.given ? `#line 1 "given.cpp"\n${end(drill.given)}` : "";
    return `${given}#line 1 "your_code.cpp"\n${end(code)}#line 1 "tests.cpp"\n${end(drill.tests)}${SHOW_AT_ONCE}`;
  }
  return `${end(drill.given)}${end(code)}${end(drill.tests)}`;
}

const countLines = (s) => end(s).split("\n").length - 1;

// Python has no #line, so rewrite `File "/app/example.py", line 40` in tracebacks instead.
export function relabel(drill, code, text) {
  if (drill.lang === "cpp") return text.replaceAll("/app/your_code.cpp", "your_code.cpp").replaceAll("/app/tests.cpp", "tests.cpp");
  const given = countLines(drill.given);
  const mine = given + countLines(code);
  return text.replace(/File "[^"]*example\.py", line (\d+)/g, (_, n) => {
    const line = Number(n);
    if (line <= given) return `File "given.py", line ${line}`;
    return line <= mine ? `File "your_code.py", line ${line - given}` : `File "tests.py", line ${line - mine}`;
  });
}

const SIGNALS = {
  134: "The program was aborted (an uncaught exception, or a failed assert).",
  136: "The program crashed: division by zero.",
  137: "The program was killed: too much time or memory.",
  139: "The program crashed: segmentation fault (bad pointer or index).",
  142: "Stopped by the timer in the tests: a deadlock, or a missed wake-up.",
};

// Runner result -> what the page shows.
// {status: "passed" | "failed" | "compile" | "crashed", tests: [{result, name}], message, output}
export function summarize(drill, code, r) {
  const show = (t) => relabel(drill, code, t).trim();
  if (!r.compiled) return { status: "compile", tests: [], message: "It does not compile yet.", output: show(r.compileOutput) };
  if (/^(Syntax|Indentation|Tab)Error:/m.test(r.stderr) && !/^(PASS|FAIL|TODO)\s/m.test(r.stdout)) {
    return { status: "compile", tests: [], message: "Syntax error: it does not run yet.", output: show(r.stderr) };
  }
  const tests = [];
  const rest = [];
  for (const line of r.stdout.split("\n")) {
    const t = /^(PASS|FAIL|TODO)\s+(.*)$/.exec(line);
    if (t) tests.push({ result: t[1], name: t[2].replace(/ - AssertionError\s*$/, "") });
    else rest.push(line);
  }
  const passed = tests.filter((t) => t.result === "PASS").length;
  const output = [rest.join("\n").trim(), show(r.stderr)].filter(Boolean).join("\n\n");
  if (r.code === 0 && !r.timedOut && passed > 0 && passed === tests.length) {
    return { status: "passed", tests, message: `All ${passed} tests pass.`, output };
  }
  let message;
  if (r.timedOut) message = "Stopped: it ran too long.";
  else if (/AddressSanitizer|LeakSanitizer|runtime error:/.test(r.stderr)) {
    message = /LeakSanitizer/.test(r.stderr) ? "Memory leak: something is never deleted." : "Memory or undefined-behavior error. See the output.";
  } else if (SIGNALS[r.code]) message = SIGNALS[r.code];
  if (message) return { status: "crashed", tests, message, output };
  if (tests.length === passed) return { status: "crashed", tests, message: "It stopped before the tests finished.", output };
  return { status: "failed", tests, message: `${passed} of ${tests.length} tests pass.`, output };
}
