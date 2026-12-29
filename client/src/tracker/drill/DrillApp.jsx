import { lazy, Suspense, useCallback, useEffect, useRef, useState } from "react";
import * as api from "../api";
import { DRILLS, drillUrl, getDrill } from "../drills";
import { buildSource, summarize } from "../drills/parse";
import { splitLine, splitPrinted } from "../drills/words";
import { applyAttempt, comesBack, levelText, localDate, niceDate, relative } from "../srs";
import Window from "../../desktop/Window";
import { useKept } from "../../desktop/kept";
import { notify } from "../../desktop/notify";
import { useSession } from "../../desktop/session";
import { useIsFront } from "../../desktop/windows";
import { tellProblems } from "../../home/news";
import { clearDraft, loadDraft, saveDraft } from "./draft";
import Button from "../../ui/Button";
import { RatingButtons } from "../../ui/Rating";
import { NothingOpen, Open, OpenHeader } from "../../ui/Open";
import { Loading, Trouble } from "../../ui/State";
import { Tabs } from "../../ui/Tabs";
import { Tag } from "../../ui/Tag";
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

const Code = ({ children }) => (
  <pre className="overflow-x-auto rounded bg-gray-100 px-3 py-2 text-small leading-5">{children}</pre>
);

const TRAIL = [{ label: "jesal.zip", href: "/" }, { label: "tracker", href: "/tracker" }, { label: "drills", href: "/tracker/drills" }];

const NotFound = () => (
  <Window id="drill" title="tracker/drills" tab="drill · jesal.zip" path={[...TRAIL, { label: "not found" }]}>
    <NothingOpen title="No drill with that name">
      <Button href="/tracker/drills" className="font-mono">Back to the drills</Button>
    </NothingOpen>
  </Window>
);

const Line = ({ line }) => {
  const { code, words } = splitLine(line);
  if (code && !words) return <pre className="whitespace-pre-wrap rounded bg-gray-100 px-3 py-2.5 font-mono text-sm [overflow-wrap:anywhere]">{code}</pre>;
  return (
    <p>
      {code && <code className="rounded bg-gray-100 px-1.5 py-0.5 text-sm [box-decoration-break:clone] [overflow-wrap:anywhere]">{code}</code>}
      {splitPrinted(words).map((part, i) =>
        part.printed ? <code key={i} className="mx-1 rounded bg-gray-100 px-1.5 py-0.5 text-sm">{part.text}</code> : <span key={i}>{i > 0 || !code || /^[.:,]/.test(part.text) ? "" : " "}{part.text}</span>
      )}
    </p>
  );
};

const Fold = ({ title, children }) => (
  <details>
    <summary className="w-fit cursor-pointer rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">{title}</summary>
    <div className="mt-2">{children}</div>
  </details>
);

// Left side: what to write, then hints, tests and the answer, each closed until you open it.
function Question({ drill, record, note, hintsOpen, onHint, answerReady, loaded }) {
  const kind = `${drill.langLabel} drill`;
  return (
    <Open aria-label="Question" className="drill-question">
      <OpenHeader color="blue" label={kind} title={drill.title}
        facts={<>
          <span className="@lg/window:hidden">{kind}</span>
          <span>{drill.minutes} min</span>
          {loaded && <span>{!record ? "Not tried yet" : record.mastered ? "Mastered" : `Level ${levelText(record).slice(6)}`}</span>}
        </>} />
      <div className="grid content-start gap-5 p-4 @sm/window:p-6">
        <div className="grid gap-3 font-sans leading-relaxed">
          {drill.question.map((line, i) => <Line key={i} line={line} />)}
        </div>
        {drill.given && (
          <div className="grid gap-2">
            <h3 className="text-sm font-bold">Already there, don&apos;t write it</h3>
            <Code>{drill.given}</Code>
          </div>
        )}
        <p className="font-sans text-sm leading-relaxed text-gray-600">
          Write your own {drill.lang === "cpp" ? "#includes" : "imports"}. Your code goes above the tests
          {drill.lang === "cpp" ? ", so it won't compile until the names they use exist" : ""}.
        </p>
        <div className="grid gap-3.5 border-t border-gray-200 pt-4 text-sm">
          <Fold title="Tests"><Code>{drill.tests}</Code></Fold>
          {note && (
            <Fold title="My note from last time">
              <p className="whitespace-pre-wrap rounded bg-gray-100 px-3 py-2 font-sans [overflow-wrap:anywhere]">{note}</p>
            </Fold>
          )}
          {drill.hints.map((hint, i) =>
            i < hintsOpen ? (
              <p key={i} className="rounded bg-gray-100 px-3 py-2 font-sans leading-relaxed [overflow-wrap:anywhere]">
                <b>Hint {i + 1}.</b> {hint}
              </p>
            ) : i === hintsOpen ? (
              <Button key={i} look="second" onClick={onHint} className="justify-self-start">Show hint {i + 1} of {drill.hints.length}</Button>
            ) : null
          )}
          {answerReady ? (
            <Fold title="Answer"><Code>{drill.answer}</Code></Fold>
          ) : (
            <p className="font-sans leading-relaxed text-gray-600">The answer opens when your tests pass, the time is up, or you rate it Failed.</p>
          )}
        </div>
      </div>
    </Open>
  );
}

function Results({ result, running, error }) {
  if (running) return <p className="font-sans text-gray-700">{running === "cpp" ? "Compiling and running…" : "Running…"} This takes a few seconds.</p>;
  if (error) return <p className="font-sans text-red-700">{error}</p>;
  if (!result) return <p className="font-sans text-gray-700">Run the tests to see results here. Clean and Struggled unlock when they all pass.</p>;
  return (
    <div className="grid gap-3">
      <p className={`font-bold ${STATUS_STYLE[result.status]}`}>{result.message}</p>
      {result.tests.length > 0 && (
        <ul className="grid gap-1.5">
          {result.tests.map((t, i) => (
            <li key={i} className="flex items-baseline gap-2">
              <Tag color={TEST[t.result][1]}>{TEST[t.result][0]}</Tag>
              <span className="min-w-0 break-words">{t.name}</span>
            </li>
          ))}
        </ul>
      )}
      {result.status === "passed" && <p className="font-sans text-gray-700">Clean: in time, no hints. Struggled: used a hint, or over time. Failed: needed the answer.</p>}
      {result.output && <Code>{result.output}</Code>}
    </div>
  );
}

// onLoad: told how many drills you have tried, once that is known
const Drill = ({ drill, onLoad }) => {
  const front = useIsFront("drill");
  const [loaded, setLoaded] = useState(false);
  const { signedIn, turn } = useSession();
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
  const [saved, setSaved] = useState(null); // the record, once you've rated it
  const [saving, setSaving] = useState(false);
  const [tab, setTab] = useState(draft.code ? "code" : "question"); // which part shows in a narrow window

  const today = localDate();
  const record = problems[drill.id];
  const limit = drill.minutes * 60;
  const late = seconds >= limit;

  const load = useCallback(async () => {
    try {
      const all = (await api.getProblems()).problems || {};
      setProblems(all);
      onLoad(DRILLS.filter((d) => all[d.id]).length);
      setLoadError("");
      setLoaded(true);
    } catch (e) {
      if (e.status !== 401) setLoadError(e.message);
    }
  }, [onLoad]);
  // Read again each time you come back: the tracker may have changed this drill's record meanwhile
  useEffect(() => {
    if (front) load();
  }, [front, load, turn]);

  useEffect(() => {
    if (loaded) tellProblems(problems);
  }, [loaded, problems]);

  // The clock counts while the drill is the window in front, and stops once it's rated
  const ticking = loaded && signedIn && !saved && front;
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
    if (running || !loaded) return;
    setTab("results");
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
      setRunError(`${e.message} Your code is safe; run it again.`);
    }
    setRunning("");
  };

  const about = `problem/${drill.id}`;
  const rate = async (r) => {
    if (saving) return;
    setSaving(true);
    const before = record || null;
    const updated = applyAttempt(before, { id: drill.id, site: "drill" }, r, note.trim(), localDate());
    try {
      await api.saveRecords([updated]);
      setProblems((p) => ({ ...p, [drill.id]: updated }));
      setSaved(updated);
      clearDraft(drill.id);
      setNote("");
      notify(`${drill.title}: ${updated.mastered ? "mastered" : `next review ${niceDate(updated.next)}, ${relative(updated.next, today)}`}`, { about, undo: () => undo(before, note) });
    } catch (e) {
      notify(`Not saved: ${e.message}`, { tone: "bad", about });
    }
    setSaving(false);
  };

  // Also when you've gone on to the next drill: this one is as it was when you come back
  const undo = async (before, oldNote) => {
    try {
      if (before) await api.saveRecords([before]);
      else await api.deleteProblem(drill.id);
      setProblems((p) => {
        const n = { ...p };
        if (before) n[drill.id] = before;
        else delete n[drill.id];
        return n;
      });
      setSaved(null);
      setNote(oldNote);
      saveDraft(drill.id, { code: code.current, seconds });
    } catch (e) {
      notify(`Not undone: ${e.message}`, { tone: "bad", about });
    }
  };

  // Everything back to blank, or back to `to`
  const restart = (to = { code: "", seconds: 0, hintsOpen: 0, result: null, passedOnce: false, note: "" }) => {
    if (to.code) saveDraft(drill.id, { code: to.code, seconds: to.seconds });
    else clearDraft(drill.id);
    code.current = to.code;
    setInitial(to.code);
    setVersion((v) => v + 1);
    setSeconds(to.seconds);
    setHintsOpen(to.hintsOpen);
    setResult(to.result);
    setRunError("");
    setPassedOnce(to.passedOnce);
    setNote(to.note);
    setSaved(null);
    setTab("code");
  };
  const startOver = () => {
    const was = { code: code.current, seconds, hintsOpen, result, passedOnce, note };
    const typed = !saved && was.code.trim();
    restart();
    if (typed) notify("Started over, your code is gone", { about: `code/${drill.id}`, undo: () => restart(was) });
  };

  // After rating: a drill that's due, else the next one never tried
  const others = DRILLS.filter((d) => d.id !== drill.id);
  const nextDrill =
    others
      .filter((d) => problems[d.id]?.next && problems[d.id].next <= today)
      .sort((a, b) => problems[a.id].next.localeCompare(problems[b.id].next))[0] || others.find((d) => !problems[d.id]);
  const failed = saved?.attempts.at(-1).result === "fail";

  return (
    <div className="flex h-full flex-col">
      <Tabs className="@lg/window:hidden" at={tab} onOpen={setTab} tabs={[["question", "Question"], ["code", "Code"], ["results", "Results"]]} />
      <div className="grid min-h-0 flex-1 grid-cols-1 @lg/window:grid-cols-[clamp(20rem,33cqw,470px)_minmax(0,1fr)]">
        <div className={`${tab === "question" ? "" : "hidden"} min-h-0 border-gray-200 @lg/window:block @lg/window:border-r`}>
          <Question drill={drill} record={record} loaded={loaded} note={saved ? "" : record?.note} hintsOpen={hintsOpen}
            onHint={() => setHintsOpen((n) => n + 1)} answerReady={loaded && (passedOnce || late || failed)} />
        </div>

        <div className={`${tab === "question" ? "hidden" : "flex"} min-h-0 flex-col @lg/window:flex`}>
          <section aria-label="Your code" className={`${tab === "code" ? "flex" : "hidden"} min-h-0 flex-1 flex-col @lg/window:flex`}>
            <div className="flex min-h-[57px] shrink-0 flex-wrap items-center gap-x-3.5 gap-y-2 border-b border-gray-200 px-3 py-2 text-sm">
              <span className="hidden @lg/window:block">{drill.file}</span>
              <span data-clock className={`mr-auto tabular-nums @lg/window:ml-auto @lg/window:mr-0 ${late ? "text-red-700" : ""}`}>
                {clock(seconds)} of {drill.minutes} min{late && <span className="hidden @sm/window:inline">, over time</span>}
              </span>
              {loaded && (
                <>
                  <Button look="second" onClick={startOver}>Start over</Button>
                  <Button onClick={run} disabled={Boolean(running)}>
                    {running ? "Running…" : "Run tests"} <span className="ml-1 hidden text-gray-300 @lg/window:inline">{isMac ? "⌘" : "Ctrl"} ↵</span>
                  </Button>
                </>
              )}
            </div>
            {loaded ? (
              <div className="relative min-h-0 flex-1 bg-[#1e1e1e]">
                <Suspense fallback={<p className="p-4 text-sm text-gray-300">Loading the editor…</p>}>
                  <Editor lang={drill.lang} initial={initial} version={version} onChange={onChange} onRun={run} />
                </Suspense>
              </div>
            ) : (
              <div className="min-h-0 flex-1">
                {loadError ? <Trouble onRetry={load}>Your progress didn&apos;t load: {loadError}</Trouble> : <Loading />}
              </div>
            )}
          </section>

          {loaded && (
            <section aria-label="Results" className={`${tab === "results" ? "flex" : "hidden"} min-h-0 flex-1 flex-col border-gray-200 text-sm @lg/window:flex @lg/window:h-[min(19rem,45cqh)] @lg/window:flex-none @lg/window:border-t`}>
              <div className="min-h-0 flex-1 overflow-y-auto p-4 @sm/window:px-5" aria-live="polite">
                <Results result={result} running={running} error={runError} />
              </div>
              <div className="shrink-0 border-t border-gray-200 px-4 py-3.5 @sm/window:px-5">
                {saved ? (
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                    <span>{saved.mastered ? "Mastered, out of rotation." : `Next review ${niceDate(saved.next)}, ${relative(saved.next, today)}.`}</span>
                    {nextDrill && (
                      <Button href={drillUrl(nextDrill.id)} className="ml-auto">Next: {nextDrill.num} {nextDrill.title}</Button>
                    )}
                  </div>
                ) : (
                  <div className="grid gap-2.5">
                    <RatingButtons onRate={rate} when={(result) => comesBack(record, result, today)} disabled={(result) => saving || (result !== "fail" && !passedOnce)} />
                    <Input value={note} onChange={(e) => setNote(e.target.value)} maxLength={2000} placeholder="Note for next time (optional)" aria-label="Note for next time" className="w-full" />
                  </div>
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};

// url: the address this window is on, /tracker/drill?id=<drill>
const DrillApp = ({ url }) => {
  const [tried, setTried] = useState(null);
  const drill = getDrill(new URL(url, window.location.href).searchParams.get("id") || "");
  if (!drill) return <NotFound />;
  return (
    <Window id="drill" title={`tracker/drills/${drill.id}`} tab={`${drill.title} · jesal.zip`}
      path={[...TRAIL, { label: drill.title }]} status={tried === null ? "" : `${tried} of ${DRILLS.length} tried`}>
      <Drill key={drill.id} drill={drill} onLoad={setTried} />
    </Window>
  );
};

export default DrillApp;
