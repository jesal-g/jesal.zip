import { DRILLS } from "./drills";
import { describe } from "./catalog";
import { LEVELS, colorOf } from "./levels";
import { NC150, SEAN } from "./patterns";
import { daysBetween, levelText, localDate, niceDate, relative } from "./srs";

// The names on the left, in order. Each has an address: /tracker is Today, the rest are /tracker/<id>.
// The same list is in desktop/apps.js, and in vercel.json for the live site.
export const SECTIONS = [
  { id: "today", label: "Today" },
  { id: "drills", label: "Drills" },
  { id: "patterns", label: "Patterns" },
  { id: "schedule", label: "Schedule" },
  { id: "items", label: "All items" },
];
export const addressOf = (id) => (id === "today" ? "/tracker" : `/tracker/${id}`);
export const sectionOf = (pathname) => /^\/tracker\/([a-z]+)/.exec(pathname)?.[1] || "today";
export const LOG = "log-attempt"; // the address of the page for logging anything is /tracker#log-attempt

// A row of a list, the same shape in every section:
//   id, title, detail, fact, alert, color  what the row shows (ui/List.jsx)
//   dots       attempts to show as dots, for how the last tries went
//   p, rec     the problem or drill, and its saved record when there is one
//   group      which part of the list it's in
//   tags       what it can be filtered by
const rowOf = (p, rec, more = {}) => ({
  id: p.id,
  p,
  rec,
  title: p.title,
  detail: p.pattern,
  color: colorOf(p),
  tags: [p.diff && `diff:${p.diff}`, p.site === "drill" ? "kind:drill" : "kind:problem", p.site !== "drill" && `pattern:${p.pattern}`].filter(Boolean),
  haystack: `${p.title} ${p.pattern} ${p.id}`.toLowerCase(),
  ...more,
});
const byName = (a, b) => a.title.localeCompare(b.title);
const stage = (r) => (!r.rec ? -1 : r.rec.mastered ? 99 : r.rec.stage);
const SORT_NAME = ["Name", byName];
const SORT_LEVEL = ["Lowest level", (a, b) => stage(a) - stage(b)];

// Only the filters that would do something: kinds of thing that are there, commonest pattern first
function usualFilters(rows) {
  const count = new Map();
  for (const r of rows) for (const t of r.tags) count.set(t, (count.get(t) || 0) + 1);
  const some = (list) => list.filter((t) => count.has(t.id));
  const patterns = [...count].filter(([t]) => t.startsWith("pattern:")).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return [
    { id: "diff", label: "Difficulty", tags: some(Object.entries(LEVELS).map(([d, [label]]) => ({ id: `diff:${d}`, label }))) },
    { id: "kind", label: "Kind", tags: some([{ id: "kind:problem", label: "Problems" }, { id: "kind:drill", label: "Drills" }]) },
    { id: "pattern", label: "Pattern", tags: patterns.map(([id]) => ({ id, label: id.slice(8) })) },
  ].filter((g) => g.tags.length > (g.id === "kind" ? 1 : 0)).map((g) => ({ ...g, match: "any" }));
}

// When a solve waiting to be rated happened. Added by hand means no day is known, so it counts for today
export const solvedOn = (entry) => (entry.source === "neetcode" ? localDate(new Date(entry.at)) : null);
function solvedText(entry, today) {
  const day = solvedOn(entry);
  if (!day) return "added by hand";
  const ago = daysBetween(day, today);
  return `solved ${ago <= 0 ? "today" : ago === 1 ? "yesterday" : niceDate(day)}`;
}

const DRILL_BY_ID = new Map(DRILLS.map((d) => [d.id, d]));
const drillTitle = (p) => (DRILL_BY_ID.has(p.id) ? `${DRILL_BY_ID.get(p.id).num} ${p.title}` : p.title);
const trackedRow = (p, more) => rowOf(p, p, { title: p.site === "drill" ? drillTitle(p) : p.title, ...more });

const today_ = (t) => {
  const rows = [
    ...t.inbox.map((entry) => {
      const p = { id: entry.slug, site: entry.site || "neetcode" };
      return rowOf({ ...p, ...describe(t.catalog, p) }, t.problems[entry.slug], { id: `new:${entry.id}`, entry, group: "rate", fact: solvedText(entry, t.today) });
    }),
    ...(t.onBreak ? [] : t.due).map((p) => trackedRow(p, { group: "due", fact: relative(p.next, t.today), alert: p.next < t.today, late: p.next < t.today })),
  ];
  return {
    rows,
    filters: usualFilters(rows),
    check: ["Overdue only", (r) => r.late],
    sorts: { late: ["Most overdue"], name: SORT_NAME, level: SORT_LEVEL },
  };
};

const drills = (t) => {
  const status = (rec) => {
    if (!rec) return ["new", "not tried yet"];
    if (rec.mastered) return ["mastered", "mastered"];
    return rec.next <= t.today ? ["due", "review due"] : ["later", `next ${niceDate(rec.next)}`];
  };
  const rows = DRILLS.map((d) => {
    const rec = t.problems[d.id];
    const [key, fact] = status(rec);
    const p = { id: d.id, site: "drill", ...describe(t.catalog, { id: d.id, site: "drill" }) };
    return rowOf(p, rec, {
      title: `${d.num} ${d.title}`, detail: `${d.minutes} min`, dots: rec?.attempts, fact, alert: key === "due", drill: d,
      tags: [`lang:${d.lang}`, `status:${key}`],
    });
  });
  const has = (id) => rows.some((r) => r.tags.includes(id));
  return {
    rows,
    filters: [
      { id: "lang", label: "Language", match: "any", tags: [{ id: "lang:cpp", label: "C++" }, { id: "lang:python", label: "Python" }] },
      { id: "status", label: "Status", match: "any", tags: [["new", "Not tried"], ["due", "Review due"], ["later", "Scheduled"], ["mastered", "Mastered"]].map(([id, label]) => ({ id: `status:${id}`, label })).filter((x) => has(x.id)) },
    ],
  };
};

const patterns = (t) => {
  const status = (rec) => {
    if (!rec) return [["new"], ""];
    if (rec.mastered) return [["tried", "mastered"], "mastered"];
    return rec.next <= t.today ? [["tried", "due"], "review due"] : [["tried"], `next ${niceDate(rec.next)}`];
  };
  const topics = new Map();
  const rows = t.patterns.entries.map((p) => {
    const rec = t.problems[p.id];
    const [keys, fact] = status(rec);
    for (const x of p.topics) topics.set(x, (topics.get(x) || 0) + 1);
    return rowOf(p, rec, {
      group: p.pattern, detail: [LEVELS[p.diff]?.[0], p.premium && "Premium"].filter(Boolean).join(", "), dots: rec?.attempts, fact, alert: fact === "review due", topics: p.topics,
      tags: [
        p.flags & NC150 && "list:nc150", p.flags & SEAN && "list:sean", (p.mine || p.tracked) && "list:mine",
        p.diff && `diff:${p.diff}`, ...keys.map((k) => `status:${k}`),
      ].filter(Boolean),
    });
  });
  const group = (id, label, tags) => ({ id, label, match: "any", tags: tags.map(([tag, name]) => ({ id: `${id}:${tag}`, label: name })) });
  return {
    rows,
    filters: [
      group("list", "List", [["nc150", "NeetCode 150"], ["sean", "Sean's list"], ["mine", "Added or logged by you"]]),
      group("diff", "Difficulty", Object.entries(LEVELS).map(([d, [label]]) => [d, label])),
      group("status", "Status", [["new", "Not attempted"], ["tried", "Attempted"], ["due", "Review due"], ["mastered", "Mastered"]]),
    ],
    topics: [...topics].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])),
  };
};

const schedule = (t) => {
  const rows = t.upcoming.map((p) => trackedRow(p, { group: p.next, fact: levelText(p) }));
  return { rows, filters: usualFilters(rows) };
};

const items = (t) => {
  const next = (a, b) => a.p.mastered - b.p.mastered || String(a.p.next || "9").localeCompare(String(b.p.next || "9"));
  const rows = t.all.map((p) => trackedRow(p, { dots: p.attempts, fact: p.mastered ? "mastered" : niceDate(p.next), alert: !p.mastered && p.next < t.today }));
  return {
    rows: rows.sort(next),
    filters: usualFilters(rows),
    sorts: { next: ["Next review"], name: SORT_NAME, level: [...SORT_LEVEL, (r) => levelText(r.p)] },
  };
};

const BUILD = { today: today_, drills, patterns, schedule, items };
// What a section lists: {rows, filters, check?, sorts?, topics?}
export const listOf = (section, t) => BUILD[section]?.(t);

// Any saved problem as a row, for one that's open but not in the list
export const rowFor = (t, id) => {
  const p = t.all.find((x) => x.id === id);
  return p ? trackedRow(p, {}) : null;
};

export const countOf = (t) => ({
  today: t.inbox.length + (t.onBreak ? 0 : t.due.length),
  drills: DRILLS.length,
  patterns: t.patterns.entries.length || undefined,
  schedule: t.upcoming.length,
  items: t.all.length,
});

export const dayText = (day, today) => (daysBetween(today, day) === 1 ? "Tomorrow" : niceDate(day));
