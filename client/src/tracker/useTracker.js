import { useEffect, useMemo, useState } from "react";
import { finish, notify, removeLater, useLeaving } from "../desktop/notify";
import { useSession } from "../desktop/session";
import { useIsFront } from "../desktop/windows";
import { tellProblems } from "../home/news";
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
  const [brk, setBrk] = useState(null); // { start } when a break is scheduled or active
  const [waiting, setInbox] = useState([]); // solves to rate
  const leaving = useLeaving();
  const inbox = useMemo(() => waiting.filter((e) => !leaving.has(`inbox/${e.id}`)), [waiting, leaving]);
  const [customPatterns, setCustomPatterns] = useState({});
  const [syncNote, setSyncNote] = useState("");

  const loadInbox = async (force = false) => {
    try {
      const d = await api.getInbox(force);
      setInbox(d.inbox || []);
      setSyncNote(d.sync?.error ? `Couldn't check GitHub just now (${d.sync.error}).` : "");
      if (force && d.sync?.checked) notify(d.sync.added ? `${d.sync.added} new solve${d.sync.added > 1 ? "s" : ""} to rate` : "No new NeetCode solves", { about: "neetcode" });
    } catch (e) {
      setSyncNote(`New solves didn't load: ${e.message}`);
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

  // On the page only. records: {id: record, or null to take it out}
  const put = (records) =>
    setProblems((now) => {
      const next = { ...now, ...records };
      for (const id in records) if (!records[id]) delete next[id];
      return next;
    });
  const recordsOf = (ids) => Object.fromEntries(ids.map((id) => [id, problems[id] || null]));
  // Saves how things were. before: from recordsOf
  const putBack = async (before) => {
    put(before);
    const old = Object.values(before).filter(Boolean);
    try {
      if (old.length) await api.saveRecords(old);
      for (const id in before) if (!before[id]) await api.deleteProblem(id);
    } catch (e) {
      notify(`Not undone: ${e.message}`, { tone: "bad" });
      loadProblems();
    }
  };

  // Save records to the database, updating the page first and undoing on failure.
  //   says  what the notice says. Leave it out for no notice
  //   undo  true to offer Undo, or what else to do once you've pressed it
  const saveAll = async (records, says, undo) => {
    const before = recordsOf(records.map((r) => r.id));
    put(Object.fromEntries(records.map((r) => [r.id, r])));
    const about = records.length === 1 ? `problem/${records[0].id}` : undefined;
    try {
      await api.saveRecords(records);
      const back = () => {
        putBack(before);
        if (undo !== true) undo();
      };
      if (says) notify(says, { about, undo: undo && back });
      return true;
    } catch (e) {
      put(before);
      notify(`Not saved: ${e.message}`, { tone: "bad", about });
      return false;
    }
  };

  // The number on the icon and the card on home go by this
  useEffect(() => {
    if (loaded) tellProblems(problems, brk);
  }, [loaded, problems, brk]);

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
  const saysNext = (rec) => `${titleOf(rec)}: ${rec.mastered ? "mastered" : `next review ${niceDate(rec.next)}, ${relative(rec.next, today)}`}`;
  const attempt = (problem, result, noteText, date) => applyAttempt(problems[problem.id], problem, result, noteText.trim(), date || today);
  // problem: {id, site}. onUndo: what else to do when you undo it
  const record = (problem, result, noteText = "", onUndo = () => {}) => {
    const updated = attempt(problem, result, noteText);
    return saveAll([updated], saysNext(updated), onUndo);
  };

  const saveEdit = (rec) => saveAll([rec], `${titleOf(rec)}: saved`, true);

  const onBreak = Boolean(brk && brk.start <= today);
  const scheduleBreak = async (start = addDays(today, 2)) => {
    try {
      setBrk((await api.setBreak({ start })).break);
      notify(start <= today ? "Break started. Reviews are paused." : `Break starts ${niceDate(start)}`);
    } catch (e) {
      notify(`Not saved: ${e.message}`, { tone: "bad" });
    }
  };
  const cancelBreak = async () => {
    const { start } = brk;
    try {
      await api.setBreak(null);
      setBrk(null);
      notify("Break removed", { about: "break", undo: () => scheduleBreak(start) });
    } catch (e) {
      notify(`Not removed: ${e.message}`, { tone: "bad" });
    }
  };
  const endBreak = async () => {
    const shifted = shiftForBreak(problems, brk.start, today);
    const days = daysBetween(brk.start, today);
    if (shifted.length && !(await saveAll(shifted))) return;
    try {
      await api.setBreak(null);
      setBrk(null);
      notify(`Welcome back. Moved ${shifted.length} review${shifted.length === 1 ? "" : "s"} ${days} day${days === 1 ? "" : "s"} later.`);
    } catch (e) {
      notify(`Dates moved, but the break didn't clear: ${e.message}`, { tone: "bad" });
    }
  };

  // Takes a solve off To rate. It's only gone for good once you can't undo any more
  const takeOff = (entry, says, undo) =>
    removeLater(`inbox/${entry.id}`, says, {
      send: () => api.dismissInbox(entry.id),
      done: () => setInbox((list) => list.filter((e) => e.id !== entry.id)),
      undo,
    });
  const rateInbox = async (entry, problem, result, noteText, date, onUndo = () => {}) => {
    const before = recordsOf([problem.id]);
    const updated = attempt(problem, result, noteText, date);
    if (!(await saveAll([updated]))) return false;
    takeOff(entry, saysNext(updated), () => {
      putBack(before);
      onUndo();
    });
    return true;
  };
  const dismissEntry = (entry) => takeOff(entry, `${titleOf({ id: entry.slug, site: entry.site })}: removed from To rate`);
  const addPastProblems = async (slugs) => {
    try {
      await finish();
      const d = await api.addPast(slugs);
      await loadInbox();
      notify(d.added === 1 ? `${titleOf({ id: slugs[0] })} is under To rate` : `${d.added} added under To rate`);
      return true;
    } catch (e) {
      notify(`Not added: ${e.message}`, { tone: "bad" });
      return false;
    }
  };

  const patterns = usePatterns(catalog, problems, customPatterns);
  // Puts a problem under a pattern, or with null back where the lists have it
  const savePattern = async (p, pattern, says) => {
    const was = customPatterns[p.id]?.pattern || null;
    const site = p.site || "neetcode";
    const show = (name) =>
      setCustomPatterns((now) => {
        const next = { ...now, [p.id]: { id: p.id, site, pattern: name } };
        if (!name) delete next[p.id];
        return next;
      });
    const send = (name) => (name ? api.setPattern(p.id, site, name) : api.resetPattern(p.id));
    const about = `pattern/${p.id}`;
    show(pattern);
    try {
      await send(pattern);
      notify(says, {
        about,
        undo: () => {
          show(was);
          send(was).catch((e) => {
            show(pattern);
            notify(`Not undone: ${e.message}`, { tone: "bad", about });
          });
        },
      });
    } catch (e) {
      show(was);
      notify(`Not saved: ${e.message}`, { tone: "bad", about });
    }
  };
  const setProblemPattern = (p, pattern) => savePattern(p, pattern, `${titleOf(p)}: now under ${pattern}`);
  const resetProblemPattern = (p) => savePattern(p, null, p.listed ? `${titleOf(p)}: back where it was` : `${titleOf(p)}: removed from the list`);

  // Nothing is lost for good here: the record is right here to save again
  const remove = async (id) => {
    const before = recordsOf([id]);
    const about = `problem/${id}`;
    put({ [id]: null });
    try {
      await api.deleteProblem(id);
      notify(`${titleOf(before[id])}: removed`, { about, undo: () => putBack(before) });
    } catch (e) {
      put(before);
      notify(`Not removed: ${e.message}`, { tone: "bad", about });
    }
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
      notify("That file isn't a backup from this page.", { tone: "bad" });
      return;
    }
    const records = newerRecords(problems, incoming);
    if (records.length === 0) notify("Nothing new in that backup.");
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
    catalog, catalogFailed, today, loaded, loadError, reload: loadProblems,
    problems, all, due, upcoming, inbox, syncNote, patterns,
    numbers: { due: due.length, week: inNextWeek, fresh: newThisWeek, mastered: all.filter((p) => p.mastered).length },
    brk, onBreak, scheduleBreak, cancelBreak, endBreak,
    checkNeetCode: () => loadInbox(true), record, rateInbox, dismissEntry, addPastProblems,
    saveEdit, remove, setProblemPattern, resetProblemPattern,
    download, restore, legacyCount: legacyNew.length, uploadLegacy,
  };
}
