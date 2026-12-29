import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import * as api from "../api";
import { DRILLS, drillUrl, getDrill } from "../drills";
import { buildSource, summarize } from "../drills/parse";
import { applyAttempt, localDate, niceDate, relative } from "../srs";
import LoginForm from "../LoginForm";
import Window from "../../desktop/Window";
import { useKept } from "../../desktop/kept";
import { signedIn as desktopSignedIn } from "../../desktop/session";
import { useIsFront } from "../../desktop/windows";
import { clearDraft, loadDraft, saveDraft } from "./draft";
import Button from "../../ui/Button";
import Link from "../../ui/Link";
import { RatingButtons } from "../../ui/Rating";
import { Tag } from "../../ui/Tag";
import { BigTitle, Heading } from "../../ui/Title";
import { Input } from "../../ui/fields";

const Editor = lazy(() => import("./Editor.jsx"));

const TEST = { PASS: ["Pass", "green"], FAIL: ["Fail", "red"], TODO: ["To do", "yellow"] };
const STATUS_STYLE = {
  passed: "text-green-700",
  failed: "text-red-700",
  compile: "text-red-700",
  crashed: "text-red-700",
};
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
const isMac = /Mac|iPhone|iPad/.test(navigator.platform);

// One pane of the drill's window: a strip saying what it is, then its content
const Pane = ({ title, right, className = "", children }) => (
  <section className={`flex min-h-0 flex-col ${className}`}>
    <div className="flex h-11 shrink-0 items-center justify-between gap-3 border-b border-gray-200 bg-gray-100 px-4 text-sm">
      <h3 className="truncate">{title}</h3>
      {right}
    </div>
    {children}
  </section>
);

const Code = ({ children }) => (
  <pre className="overflow-x-auto rounded bg-gray-100 px-3 py-2 text-small">{children}</pre>
);

const TRAIL = [{ label: "jesal.zip", href: "/" }, { label: "tracker", href: "/tracker" }];

const NotFound = () => (
  <Window id="drill" title="tracker/drills" tab="drill · jesal.zip" path={[...TRAIL, { label: "not found" }]}>
    <div className="grid justify-items-start gap-3 p-8">
      <BigTitle>No drill with that name</BigTitle>
      <Button href="/tracker">Back to the tracker</Button>
    </div>
  </Window>
);

// Left side: what to write, then hints, tests and the answer, each closed until you open it.
function Question({ drill, note, hintsOpen, onHint, answerReady }) {
  return (
    <Pane title={`${drill.num}, ${drill.langLabel}`} className="border-gray-200 @lg/window:border-r">
      <div className="grid gap-4 content-start p-4 overflow-y-auto text-sm leading-6">
        <Heading>{drill.title}</Heading>
        <ul className="grid gap-2">
          {drill.question.map((line, i) => (
            <li key={i} className="whitespace-pre-wrap break-words">{line}</li>
          ))}
        </ul>
        {drill.given && (
          <div className="grid gap-1">
            <h4 className="font-bold">Given (already there, don&apos;t write it)</h4>
            <Code>{drill.given}</Code>
          </div>
        )}
        <p className="font-sans text-gray-700">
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
              <p className="mt-2 whitespace-pre-wrap rounded bg-gray-100 px-3 py-2 font-sans">{note}</p>
            </details>
          )}
          {drill.hints.map((hint, i) =>
            i < hintsOpen ? (
              <p key={i} className="break-words rounded bg-gray-100 px-3 py-2 font-sans">
                <b>Hint {i + 1}.</b> {hint}
              </p>
            ) : i === hintsOpen ? (
              <Button key={i} look="second" onClick={onHint} className="justify-self-start">Show hint {i + 1} of {drill.hints.length}</Button>
            ) : null
          )}
          {answerReady ? (
            <details>
              <summary className="cursor-pointer">Answer</summary>
              <div className="mt-2"><Code>{drill.answer}</Code></div>
            </details>
          ) : (
            <p className="font-sans text-gray-700">The answer opens when your tests pass, the time is up, or you rate it Failed.</p>
          )}
        </div>
      </div>
    </Pane>
  );
}

function Results({ result, running, error }) {
  if (running) return <p className="font-sans text-gray-700">{running === "cpp" ? "Compiling and running…" : "Running…"} This takes a few seconds.</p>;
  if (error) return <p className="font-sans text-red-700">{error}</p>;
  if (!result) return <p className="font-sans text-gray-700">Run the tests to see results here.</p>;
  return (
    <div className="grid gap-3">
      <p className={`font-bold ${STATUS_STYLE[result.status]}`}>{result.message}</p>
      {result.tests.length > 0 && (
        <ul className="grid gap-1">
          {result.tests.map((t, i) => (
            <li key={i} className="flex items-baseline gap-2">
              <Tag color={TEST[t.result][1]}>{TEST[t.result][0]}</Tag>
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
  const [note, setNote] = useKept(`drill/${drill.id}`);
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
    desktopSignedIn("drill");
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
      setSaved({ record: updated, before, note });
      clearDraft(drill.id);
      setNote("");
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
      setNote(saved.note);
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
    <div className="flex h-full flex-col overflow-y-auto @lg/window:overflow-hidden">
      <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-1 border-b border-gray-200 px-4 py-2 text-sm">
        <Link href="/tracker" className="@sm/window:hidden">tracker</Link>
        <span className="truncate font-bold">{drill.num} {drill.title}</span>
        <span className={`ml-auto tabular-nums ${late ? "text-red-700" : ""}`}>
          {clock(seconds)} of {drill.minutes} min{late ? ", over time" : ""}
        </span>
        {auth === "in" && (
          <Button look="second" onClick={startOver}>{confirmReset ? "Delete my code?" : "Start over"}</Button>
        )}
      </header>

      <div className="grid @lg/window:min-h-0 @lg/window:flex-1 @lg/window:grid-cols-[minmax(20rem,2fr)_3fr]">
        <Question
          drill={drill}
          note={saved ? "" : record?.note}
          hintsOpen={hintsOpen}
          onHint={() => setHintsOpen((n) => n + 1)}
          answerReady={auth === "in" && (passedOnce || late || failed)}
        />

        {auth !== "in" ? (
          <Pane title="Sign in">
            <div className="p-4 text-sm">
              {loadError ? (
                <p role="alert" className="font-sans text-red-700">{loadError}</p>
              ) : auth === "checking" ? (
                <p role="status">Loading…</p>
              ) : auth === "unconfigured" ? (
                <p className="font-sans">Sign-in isn&apos;t set up here. Add TOTP_SECRET and SESSION_SECRET for this environment in Vercel, then redeploy.</p>
              ) : (
                <LoginForm onSignedIn={signedIn} />
              )}
            </div>
          </Pane>
        ) : (
          <div className="grid @lg/window:min-h-0 @lg/window:grid-rows-[3fr_2fr]">
            <Pane
              title={drill.file}
              right={
                <Button onClick={run} disabled={Boolean(running)} className="shrink-0">
                  {running ? "Running…" : "Run tests"} <span className="ml-1 hidden text-gray-300 @sm/window:inline">{isMac ? "⌘" : "Ctrl"} ↵</span>
                </Button>
              }
            >
              <div className="relative flex-1 min-h-[50cqh] @lg/window:min-h-0 bg-[#1e1e1e]">
                <Suspense fallback={<p className="p-4 text-sm text-gray-300">Loading the editor…</p>}>
                  <Editor lang={drill.lang} initial={initial} version={version} onChange={onChange} onRun={run} />
                </Suspense>
              </div>
            </Pane>

            <Pane title="Results" className="border-t border-gray-200">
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
                    <Link onClick={undo}>Undo</Link>
                    {nextDrill && (
                      <Button href={drillUrl(nextDrill.id)} className="ml-auto">Next: {nextDrill.num} {nextDrill.title}</Button>
                    )}
                  </div>
                ) : (
                  <div className="grid gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <RatingButtons onRate={rate} disabled={(result) => saving || (result !== "fail" && !passedOnce)} />
                      <Input
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        maxLength={2000}
                        placeholder="Note for next time (optional)"
                        aria-label="Note for next time"
                        className="min-w-[12rem] flex-1"
                      />
                    </div>
                    <p className="font-sans text-gray-700">
                      {passedOnce
                        ? "Clean: in time, no hints. Struggled: used a hint, or over time. Failed: needed the answer."
                        : "Clean and Struggled unlock when all tests pass."}
                    </p>
                  </div>
                )}
                {saveError && <p role="alert" className="mt-2 font-sans text-red-700">{saveError}</p>}
              </div>
            </Pane>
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
