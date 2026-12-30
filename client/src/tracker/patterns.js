import { useEffect, useMemo, useState } from "react";
import { describe, loadPatternList } from "./catalog";

// Problems by pattern: the NeetCode 150 roadmap plus Sean Prashad's LeetCode Patterns list
// (public/pattern-list.json), your own additions and moves (/api/patterns), and anything else you've logged.
export const NC150 = 1;
export const SEAN = 2;

function usePatternList() {
  const [list, setList] = useState(null);
  const [failed, setFailed] = useState(false);
  const [tries, setTries] = useState(0);
  useEffect(() => {
    setFailed(false);
    loadPatternList().then(setList, () => setFailed(true));
  }, [tries]);
  return { list, failed, retry: () => setTries((n) => n + 1) };
}

// Every problem, and the patterns in order. custom: {id: {id, site, pattern}} from /api/patterns
export function mergePatterns(list, custom, problems, catalog) {
  if (!list) return { entries: [], patterns: [] };
  const byId = new Map();
  for (const [id, site, title, diff, pattern, flags, tags, premium] of list.rows) {
    byId.set(id, { id, site, title, diff, pattern: list.patterns[pattern], flags, topics: tags.map((i) => list.tags[i]), premium: Boolean(premium), listed: true });
  }
  for (const c of Object.values(custom)) {
    const base = byId.get(c.id);
    if (base) byId.set(c.id, { ...base, pattern: c.pattern, mine: true });
    else {
      const d = describe(catalog, c);
      byId.set(c.id, { id: c.id, site: c.site, title: d.title, diff: d.diff, pattern: c.pattern, flags: 0, topics: [], mine: true });
    }
  }
  for (const rec of Object.values(problems)) {
    if (rec.site === "drill" || byId.has(rec.id)) continue;
    const d = describe(catalog, rec);
    byId.set(rec.id, { id: rec.id, site: rec.site, title: d.title, diff: d.diff, pattern: d.pattern, flags: 0, topics: [], tracked: true });
  }
  const entries = [...byId.values()].map((p) => ({ ...p, url: describe(catalog, p).url }));
  const extra = [...new Set(entries.map((p) => p.pattern))].filter((p) => !list.patterns.includes(p)).sort();
  return { entries, patterns: [...list.patterns, ...extra] };
}

export function usePatterns(catalog, problems, custom) {
  const { list, failed, retry } = usePatternList();
  const merged = useMemo(() => mergePatterns(list, custom, problems, catalog), [list, custom, problems, catalog]);
  return { ...merged, loading: !list && !failed, failed, retry };
}
