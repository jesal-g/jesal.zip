import { useEffect, useMemo, useState } from "react";
import { describe } from "./catalog";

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
    fetch("/pattern-list.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setList)
      .catch(() => setFailed(true));
  }, [tries]);
  return { list, failed, retry: () => setTries((n) => n + 1) };
}

// custom: {id: {id, site, pattern}} from /api/patterns. Gives back every problem and the patterns in order
export function usePatterns(catalog, problems, custom) {
  const { list, failed, retry } = usePatternList();
  const entries = useMemo(() => {
    if (!list) return [];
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
    return [...byId.values()].map((p) => ({ ...p, url: describe(catalog, p).url }));
  }, [list, custom, problems, catalog]);

  const patterns = useMemo(() => {
    const base = list ? list.patterns : [];
    const extra = [...new Set(entries.map((p) => p.pattern))].filter((p) => !base.includes(p)).sort();
    return [...base, ...extra];
  }, [list, entries]);

  return { entries, patterns, loading: !list && !failed, failed, retry };
}
