import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import Window from "../desktop/Window";
import { useCommand } from "../desktop/menu";
import { useKept } from "../desktop/kept";
import { signOut, signedIn as desktopSignedIn } from "../desktop/session";
import { calm } from "../desktop/motion";
import { useIsFront } from "../desktop/windows";
import Section from "./Section";
import InboxWindow from "./InboxWindow";
import EditPanel from "./EditPanel";
import {
  addDays,
  applyAttempt,
  daysBetween,
  localDate,
  niceDate,
  relative,
  shiftForBreak,
  weekStart,
} from "./srs";
import * as api from "./api";
import { clearLegacy, loadLegacy, newerRecords, parseBackup, toBackup } from "./storage";
import { describe, useCatalog } from "./catalog";
import ProblemSearch from "./ProblemSearch";
import PatternWindow from "./PatternWindow";
import DrillsWindow from "./DrillsWindow";
import LoginForm from "./LoginForm";
import { goToTracker, onLeetHost } from "./host";
import Difficulty from "./Difficulty";
import Button from "../ui/Button";
import Link from "../ui/Link";
import Message from "../ui/Message";
import { History, RatingButtons } from "../ui/Rating";
import { Tag } from "../ui/Tag";
import { BigTitle } from "../ui/Title";
import { Field, Input, TextArea } from "../ui/fields";

function useToday() {
  const [today, setToday] = useState(localDate);
  useEffect(() => {
    const id = setInterval(() => setToday(localDate()), 60000);
    return () => clearInterval(id);
  }, []);
  return today;
}

// Drills open here; LeetCode problems open on their own site in a new tab
const ProblemLink = ({ p }) => <Link href={p.url} className="break-words">{p.title}</Link>;

const TrackerApp = () => {
  const { catalog, failed: catalogFailed } = useCatalog();
  const today = useToday();
  // auth: "checking" | "unconfigured" | "out" | "in"
  const [auth, setAuth] = useState("checking");
  const [problems, setProblems] = useState({});
  const [loadError, setLoadError] = useState("");
  const [legacy, setLegacy] = useState(loadLegacy);
  const [picked, setPicked] = useKept("log/problem", null); // problem chosen in the log form
  const [note, setNote] = useKept("log/note");
  const [toast, setToast] = useState("");
  const [query, setQuery] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(null);
  const fileRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 2800);
    return () => clearTimeout(id);
  }, [toast]);

  const [editing, setEditing] = useKept("editing", null); // id of the problem being edited
  const [brk, setBrk] = useState(null); // { start } when a break is scheduled or active
  const [breakStart, setBreakStart] = useState("");
  const [inbox, setInbox] = useState([]);
  const [customPatterns, setCustomPatterns] = useState({});
  const [syncNote, setSyncNote] = useState("");

  const loadInbox = async (force = false) => {
    try {
      const d = await api.getInbox(force);
      setInbox(d.inbox || []);
      setSyncNote(d.sync?.error ? `Couldn't check GitHub just now (${d.sync.error}).` : "");
      if (force && d.sync?.checked) setToast(d.sync.added ? `Found ${d.sync.added} new submission${d.sync.added > 1 ? "s" : ""}` : "No new NeetCode submissions");
    } catch (e) {
      setSyncNote(`Inbox didn't load: ${e.message}`);
    }
  };

  const loadProblems = async () => {
    try {
      const d = await api.getProblems();
      setProblems(d.problems || {});
      setLoadError(d.warning || "");
      setAuth("in");
      loadInbox();
      api.getSettings().then((st) => setBrk(st.break)).catch(() => {});
      api.getPatterns().then(setCustomPatterns).catch(() => {});
    } catch (e) {
      if (e.status === 401) setAuth("out");
      else setLoadError(e.message);
    }
  };

  // Runs when the tracker comes to the front, so a drill you just rated is up to date here
  const front = useIsFront("tracker");
  useEffect(() => {
    if (!front) return;
    api
      .getSession()
      .then((s) => {
        if (!s.configured) setAuth("unconfigured");
        else if (s.authed) loadProblems();
        else setAuth("out");
      })
      .catch(() => setLoadError("Couldn't reach the server. Reload to try again."));
    // loadProblems only reads state setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [front]);

  const signedIn = () => {
    desktopSignedIn("tracker");
    return loadProblems();
  };
  const toLog = () => {
    document.getElementById("log-attempt")?.scrollIntoView({ behavior: calm() ? "auto" : "smooth", block: "center" });
    searchRef.current?.focus({ preventScroll: true });
  };
  useCommand("tracker", "log", auth === "in" ? toLog : null);
  useCommand("tracker", "neetcode", auth === "in" ? () => loadInbox(true) : null);

  // Save records to the database, updating the page first and undoing on failure.
  const saveAll = async (records, successMsg) => {
    const before = problems;
    const next = { ...problems };
    for (const r of records) next[r.id] = r;
    setProblems(next);
    try {
      await api.saveRecords(records);
      if (successMsg) setToast(successMsg);
      return true;
    } catch (e) {
      setProblems(before);
      if (e.status === 401) setAuth("out");
      setToast(`Not saved: ${e.message}`);
      return false;
    }
  };

  // Stored records joined with catalog details
  const all = useMemo(() => {
    return Object.values(problems).map((p) => ({ ...p, ...describe(catalog, p) }));
  }, [problems, catalog]);

  const leetcodeOnly = useMemo(
    () => Object.fromEntries(Object.entries(problems).filter(([, p]) => p.site !== "drill")),
    [problems]
  );

  const active = all.filter((p) => !p.mastered && p.next);
  const byNext = (a, b) => a.next.localeCompare(b.next) || a.title.localeCompare(b.title);
  const due = active.filter((p) => p.next <= today).sort(byNext);
  const upcoming = active.filter((p) => p.next > today).sort(byNext);
  const next30 = upcoming.filter((p) => daysBetween(today, p.next) <= 30);
  const scheduleDays = [];
  for (const p of next30) {
    const last = scheduleDays.at(-1);
    if (last && last.date === p.next) last.items.push(p);
    else scheduleDays.push({ date: p.next, items: [p] });
  }
  const ws = weekStart();
  const newThisWeek = all.filter((p) => (p.attempts || [])[0]?.date >= ws).length;
  const inNextWeek = upcoming.filter((p) => daysBetween(today, p.next) <= 7).length;

  const titleOf = (p) => describe(catalog, p).title;
  // problem: {id, site}
  const record = (problem, result, noteText = "", date = today) => {
    const updated = applyAttempt(problems[problem.id], problem, result, noteText.trim(), date || today);
    const name = titleOf(updated);
    return saveAll(
      [updated],
      updated.mastered
        ? `${name} mastered. Out of rotation.`
        : `${name}: next review ${niceDate(updated.next)} (${relative(updated.next, today)})`
    );
  };

  const saveEdit = async (rec) => {
    const saved = await saveAll([rec], `${titleOf(rec)} updated`);
    if (saved) setEditing(null);
    return saved;
  };

  const onBreak = Boolean(brk && brk.start <= today);
  const scheduleBreak = async () => {
    const start = breakStart || addDays(today, 2);
    try {
      setBrk((await api.setBreak({ start })).break);
      setToast(start <= today ? "Break started. Reviews are paused." : `Break starts ${niceDate(start)}`);
    } catch (e) {
      setToast(`Not saved: ${e.message}`);
    }
  };
  const cancelBreak = async () => {
    try {
      await api.setBreak(null);
      setBrk(null);
      setToast("Break cancelled");
    } catch (e) {
      setToast(`Not saved: ${e.message}`);
    }
  };
  const endBreak = async () => {
    const shifted = shiftForBreak(problems, brk.start, today);
    const days = daysBetween(brk.start, today);
    if (shifted.length && !(await saveAll(shifted))) return;
    try {
      await api.setBreak(null);
      setBrk(null);
      setToast(`Welcome back. Moved ${shifted.length} review${shifted.length === 1 ? "" : "s"} ${days} day${days === 1 ? "" : "s"} later.`);
    } catch (e) {
      setToast(`Dates moved, but the break didn't clear: ${e.message}`);
    }
  };

  const rateInbox = async (entry, problem, result, noteText, date) => {
    if (!(await record(problem, result, noteText, date))) return false;
    setInbox((list) => list.filter((e) => e.id !== entry.id));
    api.dismissInbox(entry.id).catch(() => {});
    return true;
  };
  const dismissEntry = (entry) => {
    setInbox((list) => list.filter((e) => e.id !== entry.id));
    api.dismissInbox(entry.id).catch((e) => setToast(`Not removed: ${e.message}`));
  };
  const addPastProblems = async (slugs) => {
    try {
      const d = await api.addPast(slugs);
      await loadInbox();
      setToast(d.added === 1 ? `Added ${titleOf({ id: slugs[0] })} to the inbox` : `Added ${d.added} to the inbox`);
      return true;
    } catch (e) {
      setToast(`Not added: ${e.message}`);
      return false;
    }
  };

  // Pattern list: log a problem, or put one under a pattern
  const logFromPatterns = (p) => {
    setPicked({ id: p.id, site: p.site });
    toLog();
  };
  const setProblemPattern = async (p, pattern) => {
    const before = customPatterns;
    setCustomPatterns({ ...before, [p.id]: { id: p.id, site: p.site || "neetcode", pattern } });
    try {
      await api.setPattern(p.id, p.site || "neetcode", pattern);
      setToast(`${titleOf(p)} is under ${pattern}`);
    } catch (e) {
      setCustomPatterns(before);
      setToast(`Not saved: ${e.message}`);
    }
  };
  const resetProblemPattern = async (p) => {
    const before = customPatterns;
    const next = { ...before };
    delete next[p.id];
    setCustomPatterns(next);
    try {
      await api.resetPattern(p.id);
    } catch (e) {
      setCustomPatterns(before);
      setToast(`Not saved: ${e.message}`);
    }
  };

  const found = picked ? { ...picked, ...describe(catalog, picked) } : null;
  const tracked = found ? problems[found.id] : null;

  const logNew = async (result) => {
    if (!found || !(await record({ id: found.id, site: found.site }, result, note))) return;
    setPicked(null);
    setNote("");
    searchRef.current?.focus();
  };

  const remove = (key) => {
    if (confirmDelete !== key) {
      setConfirmDelete(key);
      setTimeout(() => setConfirmDelete((c) => (c === key ? null : c)), 4000);
      return;
    }
    const before = problems;
    const next = { ...problems };
    delete next[key];
    setProblems(next);
    setConfirmDelete(null);
    api
      .deleteProblem(key)
      .then(() => setToast(`Removed ${titleOf(before[key])}`))
      .catch((e) => {
        setProblems(before);
        setToast(`Not removed: ${e.message}`);
      });
  };

  const download = () => {
    const blob = new Blob([toBackup(problems)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `tracker-backup-${today}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const restore = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    let incoming;
    try {
      incoming = parseBackup(await file.text());
    } catch {
      setToast("That file isn't a backup from this page.");
      return;
    }
    const records = newerRecords(problems, incoming);
    if (records.length === 0) setToast("Nothing new in that backup.");
    else saveAll(records, `Restored ${records.length} problem${records.length > 1 ? "s" : ""}`);
  };

  // Problems saved in this browser by the old browser-only version
  const legacyNew = auth === "in" ? newerRecords(problems, legacy) : [];
  const uploadLegacy = async () => {
    if (await saveAll(legacyNew, `Uploaded ${legacyNew.length} problems from this browser`)) {
      clearLegacy();
      setLegacy({});
      goToTracker(); // on leet.jesal.zip, nothing keeps us here any more
    }
  };

  const home = onLeetHost() ? "https://jesal.zip/" : "/";
  const q = query.trim().toLowerCase();
  const tableRows = all
    .filter((p) => !q || p.id.includes(q) || p.title.toLowerCase().includes(q) || p.pattern.toLowerCase().includes(q))
    .sort((a, b) => a.mastered - b.mastered || String(a.next || "9").localeCompare(String(b.next || "9")));

  const mastered = all.filter((p) => p.mastered).length;

  return (
    <Window id="tracker" title="tracker" tab="tracker · jesal.zip" path={[{ label: "jesal.zip", href: home }, { label: "tracker" }]}
      status={auth === "in" ? `${all.length} tracked, ${mastered} mastered` : ""}>
      <div className="h-full overflow-y-auto">
        <div className="px-4 @sm/window:px-6">
          <section className="grid grid-cols-1 gap-4 py-6">
            <p className="text-sm @sm/window:hidden"><Link href={home} target="_self">jesal.zip</Link></p>
            <BigTitle className="text-3xl @sm/window:text-4xl">Practice tracker</BigTitle>
            <p className="max-w-prose font-sans leading-relaxed text-gray-700">
              LeetCode problems and coding drills, on one schedule. Anything you fail comes back tomorrow, then at
              3, 7, 14, 30 and 60 days as you solve it cleanly. Clean at every step and it&apos;s mastered.
            </p>
            {auth === "in" && (
              <dl className="grid grid-cols-2 gap-2 @sm/window:grid-cols-4">
                {[
                  [due.length, "due today"],
                  [inNextWeek, "next 7 days"],
                  [newThisWeek, "new this week"],
                  [mastered, "mastered"],
                ].map(([value, label]) => (
                  <div key={label} className="flex flex-col-reverse rounded bg-gray-100 px-3 py-2">
                    <dt className="text-small text-gray-600">{label}</dt>
                    <dd className="text-2xl font-bold tabular-nums">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            {loadError && <Message tone="bad">{loadError}</Message>}
            {auth === "unconfigured" && (
              <Message tone="bad">
                The database isn&apos;t connected yet. Add the Upstash Redis store and the TOTP_SECRET and
                SESSION_SECRET environment variables in Vercel, then redeploy.
              </Message>
            )}
            {catalogFailed && <Message tone="bad">Couldn&apos;t load problem details. Reload the page to try again.</Message>}
            {auth === "in" && legacyNew.length > 0 && (
              <Message>
                <span className="min-w-0 flex-1">
                  {legacyNew.length} problem{legacyNew.length > 1 ? "s are" : " is"} saved in this browser from before the database.
                </span>
                <Button onClick={uploadLegacy}>Upload to database</Button>
              </Message>
            )}
            {auth === "in" && onBreak && (
              <Message>
                <span className="min-w-0 flex-1">
                  On break since {niceDate(brk.start)}. Reviews are paused. When you&apos;re back, every review that came due
                  during the break moves later by the number of days you were away.
                </span>
                <Button onClick={endBreak}>I&apos;m back</Button>
              </Message>
            )}
            {auth === "in" && brk && !onBreak && (
              <Message>
                <span className="min-w-0 flex-1">Break starts {niceDate(brk.start)} ({relative(brk.start, today)}).</span>
                <Button look="second" onClick={cancelBreak}>Cancel break</Button>
              </Message>
            )}
            {auth === "in" && !brk && (
              <details className="text-sm">
                <summary className="cursor-pointer">Going on a break?</summary>
                <div className="mt-3 flex flex-wrap items-end gap-2">
                  <Field label="First day off">
                    <Input type="date" value={breakStart || addDays(today, 2)} min={today} onChange={(e) => setBreakStart(e.target.value)} />
                  </Field>
                  <Button onClick={scheduleBreak} className="py-2">Schedule break</Button>
                </div>
                <p className="mt-2 max-w-prose font-sans text-gray-700">
                  Reviews pause from that day. Press &quot;I&apos;m back&quot; when you return and due dates move later by the
                  length of the break.
                </p>
              </details>
            )}
            {auth === "in" && <p className="text-sm"><Link onClick={signOut}>Sign out on this device</Link></p>}
          </section>

          {auth === "out" && (
            <Section title="Sign in">
              <LoginForm onSignedIn={signedIn} />
            </Section>
          )}

          {auth === "checking" && !loadError && (
            <p role="status" className="border-t border-gray-200 py-6">Loading…</p>
          )}

          {auth === "in" && (
            <>
              <div className="border-t border-gray-200 @lg/window:grid @lg/window:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] @lg/window:gap-x-10">
                <div>
                  <InboxWindow
                    inbox={inbox}
                    catalog={catalog}
                    problems={problems}
                    onRate={rateInbox}
                    onDismiss={dismissEntry}
                    onAddPast={addPastProblems}
                    onSync={() => loadInbox(true)}
                    syncNote={syncNote}
                  />

                  <Section title="Due today" note={onBreak || !due.length ? "" : `${due.length} to review`}>
                    {onBreak ? (
                      <p className="font-sans text-gray-700">Paused for your break. Press &quot;I&apos;m back&quot; at the top when you return.</p>
                    ) : due.length === 0 ? (
                      <p className="font-sans text-gray-700">
                        {all.length
                          ? "No reviews due today. Do a new drill, or a new problem and log it below."
                          : "Nothing here yet. Log your first attempt below, especially a failed one. Those are what this queue is for."}
                      </p>
                    ) : (
                      <ul className="grid grid-cols-1 gap-3 @xl/window:grid-cols-2">
                        {due.map((p) => {
                          const late = p.next < today;
                          return (
                            <li key={p.id} className="grid content-start gap-2 rounded border border-gray-200 p-3">
                              <div className="flex flex-wrap items-center gap-2">
                                <ProblemLink p={p} />
                                <Difficulty level={p.diff} />
                                <Tag>{p.pattern}</Tag>
                              </div>
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-small text-gray-600">
                                <span className={late ? "text-red-700" : ""}>{late ? relative(p.next, today) : "due today"}</span>
                                <span>level {p.stage} of 5</span>
                                <History attempts={p.attempts} />
                              </div>
                              {p.note && (
                                <details className="text-sm">
                                  <summary className="cursor-pointer">Show my key insight (try first)</summary>
                                  <p className="mt-1 whitespace-pre-wrap rounded bg-gray-100 px-3 py-2 font-sans">{p.note}</p>
                                </details>
                              )}
                              {p.site === "drill" ? (
                                <Button href={p.url} className="justify-self-start">Open drill</Button>
                              ) : (
                                <RatingButtons onRate={(result) => record(p, result)} />
                              )}
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </Section>

                  <Section id="log-attempt" title="Log an attempt">
                    <div className="grid gap-4">
                      <div className="grid items-start gap-3 @sm/window:grid-cols-2">
                        <ProblemSearch catalog={catalog} onPick={setPicked} label="NeetCode problem" inputRef={searchRef} />
                        <div className={`grid min-h-[4rem] content-center gap-1 rounded border px-3 py-2 ${found ? "border-gray-300" : "border-dashed border-gray-400"}`}>
                          {!found ? (
                            <span className="font-sans text-gray-700">Search by name and pick the problem.</span>
                          ) : (
                            <>
                              <div className="flex flex-wrap items-center gap-2">
                                <ProblemLink p={found} />
                                <Difficulty level={found.diff} />
                                <Tag>{found.pattern}</Tag>
                              </div>
                              {tracked && (
                                <span className="font-sans text-sm text-gray-700">
                                  Already tracked{tracked.mastered ? " (mastered)" : `, next review ${niceDate(tracked.next)}`}. Logging now counts as a review.
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                      <Field label="Key insight (optional, hidden at review time until you choose to show it)">
                        <TextArea value={note} onChange={(e) => setNote(e.target.value)} rows={2} placeholder="What you'd tell yourself next time" />
                      </Field>
                      <RatingButtons onRate={logNew} disabled={!found} />
                    </div>
                  </Section>
                </div>
                <div className="border-t border-gray-200 @lg/window:border-t-0">
                  <Section title="Schedule" note="next 30 days">
                    {scheduleDays.length === 0 ? (
                      <p className="font-sans text-gray-700">
                        {upcoming.length
                          ? `Nothing in the next 30 days. ${upcoming.length} scheduled later.`
                          : "Nothing scheduled yet. Everything you do gets a review date here."}
                      </p>
                    ) : (
                      <div className="grid divide-y divide-gray-200">
                        {scheduleDays.map((d) => (
                          <div key={d.date} className="grid gap-1 py-2.5 @sm/window:grid-cols-[8.5rem_1fr] @sm/window:gap-3">
                            <div>
                              <div className="text-sm font-bold">{niceDate(d.date)}</div>
                              <div className="text-small text-gray-600">
                                {relative(d.date, today)}{d.items.length > 1 ? `, ${d.items.length} reviews` : ""}
                              </div>
                            </div>
                            <ul className="grid min-w-0 gap-1.5">
                              {d.items.map((p) => (
                                <li key={p.id} className="flex flex-wrap items-center gap-2 text-sm">
                                  <ProblemLink p={p} />
                                  <Difficulty level={p.diff} />
                                  {p.site === "drill" && <Tag>{p.pattern}</Tag>}
                                  <span className="text-small text-gray-600">level {p.stage} of 5</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        ))}
                        {upcoming.length > next30.length && (
                          <p className="pt-2 text-small text-gray-600">{upcoming.length - next30.length} more scheduled after 30 days.</p>
                        )}
                      </div>
                    )}
                  </Section>

                  <DrillsWindow problems={problems} today={today} paused={onBreak} />
                </div>
              </div>

              <PatternWindow
                catalog={catalog}
                problems={leetcodeOnly}
                custom={customPatterns}
                today={today}
                onLog={logFromPatterns}
                onSetPattern={setProblemPattern}
                onResetPattern={resetProblemPattern}
              />

              <Section title="All items" note={`${all.length} tracked`}>
                <div className="grid gap-3">
                  <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search names and patterns" aria-label="Search problems and drills" />
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-small text-gray-600">
                          {["Name", "History", "Level", "Next review"].map((h) => <th key={h} className="py-2 pr-4 font-normal">{h}</th>)}
                          <th className="py-2"><span className="sr-only">Change</span></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 border-t border-gray-200">
                        {tableRows.length === 0 && (
                          <tr>
                            <td colSpan={5} className="py-3 font-sans text-gray-700">
                              {all.length ? "Nothing matches." : "Problems and drills you've done show up here."}
                            </td>
                          </tr>
                        )}
                        {tableRows.map((p) => (
                          <Fragment key={p.id}>
                            <tr className="whitespace-nowrap">
                              <td className="py-2 pr-4">
                                <ProblemLink p={p} /> <span className="ml-1 text-small text-gray-600">{p.pattern}</span>
                              </td>
                              <td className="py-2 pr-4"><History attempts={p.attempts} last={8} /></td>
                              <td className="py-2 pr-4 tabular-nums">{p.mastered ? "done" : `${p.stage} of 5`}</td>
                              <td className="py-2 pr-4">{p.mastered ? "mastered" : niceDate(p.next)}</td>
                              <td className="space-x-3 py-2 text-right">
                                <Link onClick={() => setEditing(editing === p.id ? null : p.id)}>{editing === p.id ? "Close" : "Edit"}</Link>
                                <Link onClick={() => remove(p.id)} className={confirmDelete === p.id ? "text-red-700" : ""}>
                                  {confirmDelete === p.id ? "Remove it for good?" : "Remove"}
                                </Link>
                              </td>
                            </tr>
                            {editing === p.id && (
                              <tr>
                                <td colSpan={5} className="pb-3">
                                  <EditPanel record={problems[p.id]} onSave={saveEdit} onCancel={() => setEditing(null)} />
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </Section>

              <Section title="Backup">
                <div className="grid gap-3">
                  <p className="max-w-prose font-sans leading-relaxed text-gray-700">
                    Your problems and drills are saved in your database and sync to any device you sign in on. You can also
                    download a copy. Restoring a backup merges it in: for a problem in both, the more recent copy wins.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <Button onClick={download}>Download backup</Button>
                    <Button look="second" onClick={() => fileRef.current?.click()}>Restore from backup</Button>
                    <input ref={fileRef} type="file" accept="application/json,.json" onChange={restore} className="hidden" />
                  </div>
                  {catalog && (
                    <p className="font-sans text-sm text-gray-700">
                      The problem list covers {catalog.count.toLocaleString()} NeetCode problems. For a newer one, paste its neetcode.io link.
                    </p>
                  )}
                </div>
              </Section>
            </>
          )}
        </div>
      </div>

      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-5 left-1/2 max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-lg bg-gray-800 px-4 py-2 text-sm text-white shadow-lg transition-opacity ${toast ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        {toast}
      </div>
    </Window>
  );
};

export default TrackerApp;
