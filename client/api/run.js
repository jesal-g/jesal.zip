import { isAuthed } from "./_lib/auth.js";
import { RUN_LANGS, RunnerError, runProgram } from "./_lib/runner.js";

const MAX_SOURCE = 64 * 1024; // characters, your code plus the tests

// POST /api/run {lang: "cpp" | "python", source} -> {compiled, compileOutput, stdout, stderr, code, timedOut}
// Signed in only, so nobody else can use this site to run code.
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!isAuthed(req)) return res.status(401).json({ error: "Sign in first." });
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  const { lang, source } = req.body || {};
  if (!RUN_LANGS.includes(lang) || typeof source !== "string" || !source.trim()) {
    return res.status(400).json({ error: "Send lang (cpp or python) and source." });
  }
  if (source.length > MAX_SOURCE) return res.status(413).json({ error: "That's too much code to run (64 KB at most)." });
  try {
    return res.status(200).json(await runProgram({ lang, source }));
  } catch (e) {
    console.error(e);
    return res.status(502).json({ error: e instanceof RunnerError ? e.message : "The code runner failed. Try again." });
  }
}
