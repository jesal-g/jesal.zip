import { useEffect, useMemo, useState } from "react";
import { useSession } from "../desktop/session";
import { useIsFront } from "../desktop/windows";
import * as api from "./api";
import { describe, useCatalog } from "./catalog";
import { goToTracker } from "./host";
import { usePatterns } from "./patterns";
import { addDays, applyAttempt, daysBetween, localDate, niceDate, relative, shiftForBreak, weekStart } from "./srs";
import { clearLegacy, loadLegacy, newerRecords, parseBackup, toBackup } from "./storage";

function useToday() {
  const [today, setToday] = useState(localDate);
  useEffect(() => {
    const id = setInterval(() => setToday(localDate()), 60000);
    return () => clearInterval(id);
  }, []);
  return today;
}

// Everything the tracker knows and can do. What it looks like is in the other files here.
export function useTracker() {
  const { catalog, failed: catalogFailed } = useCatalog();
  const today = useToday();
  const [loaded, setLoaded] = useState(false);
  const { turn } = useSession();
  const [problems, setProblems] = useState({});
  const [loadError, setLoadError] = useState("");
  const [legacy, setLegacy] = useState(loadLegacy);
  const [toast, setToast] = useState("");
  const [brk, setBrk] = useState(null); // { start } when a break is scheduled or active
  const [inbox, setInbox] = useState([]);
  const [customPatterns, setCustomPatterns] = useState({});
  const [syncNote, setSyncNote] = useState("");

  useEffect(() => {
    if (!toast) return;
    const id = setTimeout(() => setToast(""), 2800);
    return () => clearTimeout(id);
  }, [toast]);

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
      setLoaded(true);
      loadInbox();
      api.getSettings().then((st) => setBrk(st.break)).catch(() => {});
      api.getPatterns().then(setCustomPatterns).catch(() => {});
    } catch (e) {
      if (e.status !== 401) setLoadError(e.message);
    }
  };

  // Runs when the tracker comes to the front and after signing in again, so a drill you just rated is up to date here
  const front = useIsFront("tracker");
  useEffect(() => {
    if (front) loadProblems();
    // loadProblems only reads state setters
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [front, turn]);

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
      setToast(`Not saved: ${e.message}`);
      return false;
    }
  };

  // Stored records joined with catalog details
  const all = useMemo(() => {
    return Object.values(problems).map((p) => ({ ...p, ...describe(catalog, p) }));
  }, [problems, catalog]);

  const active = all.filter((p) => !p.mastered && p.next);
  const byNext = (a, b) => a.next.localeCompare(b.next) || a.title.localeCompare(b.title);
  const due = active.filter((p) => p.next <= today).sort(byNext);
  const upcoming = active.filter((p) => p.next > today).sort(byNext);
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

  const saveEdit = (rec) => saveAll([rec], `${titleOf(rec)} updated`);

  const onBreak = Boolean(brk && brk.start <= today);
  const scheduleBreak = async (start = addDays(today, 2)) => {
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
      setToast(d.added === 1 ? `${titleOf({ id: slugs[0] })} is under To rate` : `${d.added} added under To rate`);
      return true;
    } catch (e) {
      setToast(`Not added: ${e.message}`);
      return false;
    }
  };

  const patterns = usePatterns(catalog, problems, customPatterns);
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

  const remove = (key) => {
    const before = problems;
    const next = { ...problems };
    delete next[key];
    setProblems(next);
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
  const legacyNew = loaded ? newerRecords(problems, legacy) : [];
  const uploadLegacy = async () => {
    if (await saveAll(legacyNew, `Uploaded ${legacyNew.length} problems from this browser`)) {
      clearLegacy();
      setLegacy({});
      goToTracker(); // on leet.jesal.zip, nothing keeps us here any more
    }
  };

  return {
    catalog, catalogFailed, today, loaded, loadError, toast, setToast,
    problems, all, due, upcoming, inbox, syncNote, patterns,
    numbers: { due: due.length, week: inNextWeek, fresh: newThisWeek, mastered: all.filter((p) => p.mastered).length },
    brk, onBreak, scheduleBreak, cancelBreak, endBreak,
    checkNeetCode: () => loadInbox(true), record, rateInbox, dismissEntry, addPastProblems,
    saveEdit, remove, setProblemPattern, resetProblemPattern,
    download, restore, legacyCount: legacyNew.length, uploadLegacy,
  };
}
