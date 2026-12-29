import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import * as api from "../api";
import { DRILLS, drillUrl, getDrill } from "../drills";
import { buildSource, summarize } from "../drills/parse";
import { applyAttempt, localDate, niceDate, relative } from "../srs";
import LoginForm from "../LoginForm";
import Window from "../../desktop/Window";
import { sessionChanged } from "../../desktop/session";
import { useIsFront } from "../../desktop/windows";
import { clearDraft, loadDraft, saveDraft } from "./draft";

const Editor = lazy(() => import("./Editor.jsx"));

const RATINGS = [
  { result: "ok", label: "Clean", help: "in time, no hints", cls: "bg-green-700 hover:bg-green-800" },
  { result: "hint", label: "Struggled", help: "used a hint, or over time", cls: "bg-yellow-600 hover:bg-yellow-700" },
  { result: "fail", label: "Failed", help: "needed the answer", cls: "bg-red-600 hover:bg-red-700" },
];
const TEST_STYLE = {
  PASS: "bg-green-100 text-green-800",
  FAIL: "bg-red-100 text-red-800",
  TODO: "bg-yellow-100 text-yellow-800",
};
const STATUS_STYLE = {
  passed: "text-green-700",
  failed: "text-red-700",
  compile: "text-red-700",
  crashed: "text-red-700",
};
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

const Panel = ({ title, right, className = "", children }) => (
  <section className={`flex flex-col min-h-0 bg-white rounded-lg shadow-lg overflow-hidden ${className}`}>
    <div className="flex items-center justify-between gap-3 bg-gray-800 text-white px-3 py-1.5 text-sm">
      <h2 className="truncate">{title}</h2>
      {right}
    </div>
    {children}
  </section>
);

const Code = ({ children }) => (
  <pre className="overflow-x-auto rounded bg-gray-100 px-3 py-2 text-[13px] leading-5 text-gray-900">{children}</pre>
);

const TRAIL = [{ label: "jesal.zip", href: "/" }, { label: "tracker", href: "/tracker" }];

const NotFound = () => (
  <Window id="drill" title="tracker/drills" tab="drill · jesal.zip" path={[...TRAIL, { label: "not found" }]}>
    <div className="grid justify-items-start gap-3 p-8">
      <h2 className="text-xl font-bold">No drill with that name</h2>
      <a href="/tracker" className="text-blue-600 hover:underline">← Back to the tracker</a>
    </div>
  </Window>
);

// Left side: what to write, then hints, tests and the answer, each closed until you open it.
function Question({ drill, note, hintsOpen, onHint, answerReady }) {
  return (
    <Panel title={`${drill.num} · ${drill.langLabel}`} className="lg:overflow-hidden">
      <div className="grid gap-4 content-start p-4 overflow-y-auto text-sm leading-6">
        <h1 className="text-lg font-bold leading-7">{drill.title}</h1>
        <ul className="grid gap-2">
          {drill.question.map((line, i) => (
            <li key={i} className="whitespace-pre-wrap break-words">{line}</li>
          ))}
        </ul>
        {drill.given && (
          <div className="grid gap-1">
            <h3 className="font-bold">Given (already there, don&apos;t write it)</h3>
            <Code>{drill.given}</Code>
          </div>
        )}
        <p className="text-xs leading-5 text-gray-600">
          Write your own {drill.lang === "cpp" ? "#includes" : "imports"}. Your code goes above the tests
          {drill.lang === "cpp" ? ", so it won't compile until the names they use exist" : ""}.
        </p>
        <div className="grid gap-2 border-t border-gray-200 pt-3">
          <details>
            <summary className="cursor-pointer">Tests</summary>
            <div className="mt-2"><Code>{drill.tests}</Code></div>
          </details>
          {note && (
            <details>
              <summary className="cursor-pointer">My note from last time</summary>
              <p className="mt-2 whitespace-pre-wrap rounded bg-gray-100 px-3 py-2">{note}</p>
            </details>
          )}
          {drill.hints.map((hint, i) =>
            i < hintsOpen ? (
              <div key={i} className="rounded bg-yellow-50 px-3 py-2 break-words">
                <b>Hint {i + 1}.</b> {hint}
              </div>
            ) : i === hintsOpen ? (
              <button key={i} onClick={onHint} className="justify-self-start text-blue-600 hover:underline">
                Show hint {i + 1} of {drill.hints.length}
              </button>
            ) : null
          )}
          {answerReady ? (
            <details>
              <summary className="cursor-pointer">Answer</summary>
              <div className="mt-2"><Code>{drill.answer}</Code></div>
            </details>
          ) : (
            <p className="text-gray-600">The answer opens when your tests pass, the time is up, or you rate it Failed.</p>
          )}
        </div>
      </div>
    </Panel>
  );
}

function Results({ result, running, error }) {
  if (running) return <p className="text-gray-600">{running === "cpp" ? "Compiling and running…" : "Running…"} This takes a few seconds.</p>;
  if (error) return <p className="text-red-700">{error}</p>;
  if (!result) return <p className="text-gray-600">Run the tests to see results here.</p>;
  return (
    <div className="grid gap-3">
      <p className={`font-bold ${STATUS_STYLE[result.status]}`}>{result.message}</p>
      {result.tests.length > 0 && (
        <ul className="grid gap-1">
          {result.tests.map((t, i) => (
            <li key={i} className="flex items-baseline gap-2">
              <span className={`text-xs px-1.5 rounded ${TEST_STYLE[t.result]}`}>{t.result}</span>
              <span className="min-w-0 break-words">{t.name}</span>
            </li>
          ))}
        </ul>
      )}
      {result.output && <Code>{result.output}</Code>}
    </div>
  );
}

const Drill = ({ drill }) => {
  const front = useIsFront("drill");
  const [auth, setAuth] = useState("checking"); // "checking" | "unconfigured" | "out" | "in"
  const [loadError, setLoadError] = useState("");
  const [problems, setProblems] = useState({});
  const [draft] = useState(() => loadDraft(drill.id));
  const [initial, setInitial] = useState(draft.code); // text the editor starts with
  const [version, setVersion] = useState(0);
  const code = useRef(draft.code);
  const [seconds, setSeconds] = useState(draft.seconds);
  const [hintsOpen, setHintsOpen] = useState(0);
  const [running, setRunning] = useState("");
  const [result, setResult] = useState(null);
  const [runError, setRunError] = useState("");
  const [passedOnce, setPassedOnce] = useState(false);
  const [note, setNote] = useState("");
  const [saved, setSaved] = useState(null); // {record, before} once rated
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [confirmReset, setConfirmReset] = useState(false);

  const record = problems[drill.id];
  const limit = drill.minutes * 60;
  const late = seconds >= limit;

  const load = useCallback(async () => {
    try {
      const s = await api.getSession();
      if (!s.configured) return setAuth("unconfigured");
      if (!s.authed) return setAuth("out");
      setProblems((await api.getProblems()).problems || {});
      setLoadError("");
      setAuth("in");
    } catch (e) {
      if (e.status === 401) setAuth("out");
      else setLoadError("Couldn't reach the server. Reload to try again.");
    }
  }, []);
  // Read again each time you come back: the tracker may have changed this drill's record meanwhile
  useEffect(() => {
    if (front) load();
  }, [front, load]);
  const signedIn = () => {
    sessionChanged("drill");
    return load();
  };

  // The clock counts while the drill is the window in front, and stops once it's rated
  const ticking = auth === "in" && !saved && front;
  useEffect(() => {
    if (!ticking) return;
    const id = setInterval(() => {
      if (!document.hidden) setSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [ticking]);
  useEffect(() => {
    if (ticking && seconds % 5 === 0) saveDraft(drill.id, { code: code.current, seconds });
  }, [ticking, seconds, drill.id]);

  const onChange = (text) => {
    code.current = text;
    if (!saved) saveDraft(drill.id, { code: text, seconds });
  };

  const run = async () => {
    if (running || auth !== "in") return;
    const mine = code.current;
    if (!mine.trim()) {
      setResult(null);
      setRunError("Nothing to run yet. Write your code first.");
      return;
    }
    setRunning(drill.lang);
    setRunError("");
    try {
      const s = summarize(drill, mine, await api.runCode(drill.lang, buildSource(drill, mine)));
      setResult(s);
      if (s.status === "passed") setPassedOnce(true);
    } catch (e) {
      setResult(null);
      if (e.status === 401) setAuth("out"); // the draft is kept, so nothing is lost
      else setRunError(`${e.message} Your code is safe; run it again.`);
    }
    setRunning("");
  };

  const rate = async (r) => {
    if (saving) return;
    setSaving(true);
    setSaveError("");
    const before = record || null;
    const updated = applyAttempt(before, { id: drill.id, site: "drill" }, r, note.trim(), localDate());
    try {
      await api.saveRecords([updated]);
      setProblems((p) => ({ ...p, [drill.id]: updated }));
      setSaved({ record: updated, before });
      clearDraft(drill.id);
    } catch (e) {
      if (e.status === 401) setAuth("out");
      setSaveError(`Not saved: ${e.message}`);
    }
    setSaving(false);
  };

  const undo = async () => {
    if (saving) return;
    setSaving(true);
    setSaveError("");
    try {
      if (saved.before) await api.saveRecords([saved.before]);
      else await api.deleteProblem(drill.id);
      setProblems((p) => {
        const n = { ...p };
        if (saved.before) n[drill.id] = saved.before;
        else delete n[drill.id];
        return n;
      });
      setSaved(null);
      saveDraft(drill.id, { code: code.current, seconds });
    } catch (e) {
      setSaveError(`Not undone: ${e.message}`);
    }
    setSaving(false);
  };

  const startOver = () => {
    if (!confirmReset && !saved && code.current.trim()) {
      setConfirmReset(true);
      setTimeout(() => setConfirmReset(false), 4000);
      return;
    }
    clearDraft(drill.id);
    code.current = "";
    setInitial("");
    setVersion((v) => v + 1);
    setSeconds(0);
    setHintsOpen(0);
    setResult(null);
    setRunError("");
    setPassedOnce(false);
    setNote("");
    setSaved(null);
    setSaveError("");
    setConfirmReset(false);
  };

  // After rating: a drill that's due, else the next one never tried
  const today = localDate();
  const others = DRILLS.filter((d) => d.id !== drill.id);
  const nextDrill =
    others
      .filter((d) => problems[d.id]?.next && problems[d.id].next <= today)
      .sort((a, b) => problems[a.id].next.localeCompare(problems[b.id].next))[0] || others.find((d) => !problems[d.id]);
  const failed = saved?.record.attempts.at(-1).result === "fail";

  return (
    <div className="flex h-full flex-col gap-3 overflow-y-auto bg-gray-100 p-3 lg:overflow-hidden">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-1 px-1 text-sm">
        <a href="/tracker" className="text-blue-700 hover:underline">← tracker</a>
        <span className="truncate font-bold">{drill.num} {drill.title}</span>
        <span className={`ml-auto tabular-nums ${late ? "text-red-700 font-bold" : ""}`}>
          {clock(seconds)} / {drill.minutes} min{late ? " · over time" : ""}
        </span>
        {auth === "in" && (
          <button onClick={startOver} className="underline hover:text-red-700">
            {confirmReset ? "Delete my code?" : "Start over"}
          </button>
        )}
      </header>

      <div className="grid gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(20rem,2fr)_3fr]">
        <Question
          drill={drill}
          note={saved ? "" : record?.note}
          hintsOpen={hintsOpen}
          onHint={() => setHintsOpen((n) => n + 1)}
          answerReady={auth === "in" && (passedOnce || late || failed)}
        />

        {auth !== "in" ? (
          <Panel title="login.sh">
            <div className="p-4 text-sm">
              {loadError ? (
                <p className="text-red-700">{loadError}</p>
              ) : auth === "checking" ? (
                <p className="text-gray-600">Loading…</p>
              ) : auth === "unconfigured" ? (
                <p>Sign-in isn&apos;t set up here. Add TOTP_SECRET and SESSION_SECRET for this environment in Vercel, then redeploy.</p>
              ) : (
                <LoginForm onSignedIn={signedIn} />
              )}
            </div>
          </Panel>
        ) : (
          <div className="grid gap-3 lg:min-h-0 lg:grid-rows-[3fr_2fr]">
            <Panel
              title={drill.file}
              right={
                <button
                  onClick={run}
                  disabled={Boolean(running)}
                  className="shrink-0 bg-blue-600 hover:bg-blue-500 rounded px-3 py-0.5 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  {running ? "Running…" : "Run tests"} <span className="hidden sm:inline text-blue-200">{isMac ? "⌘" : "Ctrl"} ↵</span>
                </button>
              }
            >
              <div className="relative flex-1 min-h-[50vh] lg:min-h-0 bg-[#1e1e1e]">
                <Suspense fallback={<p className="p-4 text-sm text-gray-300">Loading the editor…</p>}>
                  <Editor lang={drill.lang} initial={initial} version={version} onChange={onChange} onRun={run} />
                </Suspense>
              </div>
            </Panel>

            <Panel title="results">
              <div className="flex-1 min-h-0 overflow-y-auto p-4 text-sm" aria-live="polite">
                <Results result={result} running={running} error={runError} />
              </div>
              <div className="border-t border-gray-200 px-4 py-3 text-sm">
                {saved ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span>
                      Saved.{" "}
                      {saved.record.mastered
                        ? "Mastered, out of rotation."
                        : `Next review ${niceDate(saved.record.next)} (${relative(saved.record.next, today)}).`}
                    </span>
                    <button onClick={undo} className="underline hover:text-red-700">Undo</button>
                    {nextDrill && (
                      <a href={drillUrl(nextDrill.id)} className="ml-auto bg-gray-800 hover:bg-gray-700 text-white px-3 py-1.5 rounded">
                        Next: {nextDrill.num} {nextDrill.title}
                      </a>
                    )}
                  </div>
                ) : (
                  <div className="grid gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {RATINGS.map((b) => (
                        <button
                          key={b.result}
                          onClick={() => rate(b.result)}
                          disabled={saving || (b.result !== "fail" && !passedOnce)}
                          title={b.help}
                          className={`${b.cls} text-white font-bold px-3 py-1 rounded disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500`}
                        >
                          {b.label}
                        </button>
                      ))}
                      <input
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        maxLength={2000}
                        placeholder="Note for next time (optional)"
                        aria-label="Note for next time"
                        className="flex-1 min-w-[12rem] border border-gray-300 rounded px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
                      />
                    </div>
                    <p className="text-xs text-gray-600">
                      {passedOnce
                        ? "Clean: in time, no hints. Struggled: used a hint, or over time. Failed: needed the answer."
                        : "Clean and Struggled unlock when all tests pass."}
                    </p>
                  </div>
                )}
                {saveError && <p className="mt-2 text-red-700">{saveError}</p>}
              </div>
            </Panel>
          </div>
        )}
      </div>
    </div>
  );
};

// url: the address this window is on, /tracker/drill?id=<drill>
const DrillApp = ({ url }) => {
  const drill = getDrill(new URL(url, window.location.href).searchParams.get("id") || "");
  if (!drill) return <NotFound />;
  return (
    <Window id="drill" title={`tracker/drills/${drill.id}`} tab={`${drill.num} ${drill.title} · jesal.zip`}
      path={[...TRAIL, { label: drill.title }]}>
      <Drill key={drill.id} drill={drill} />
    </Window>
  );
};

export default DrillApp;
