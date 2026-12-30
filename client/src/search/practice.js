import * as api from "../tracker/api";
import { loadCatalog, loadPatternList } from "../tracker/catalog";
import { DRILLS, drillUrl } from "../tracker/drills";
import { colorOf, levelName } from "../tracker/levels";
import { mergePatterns } from "../tracker/patterns";
import { addressOf, patternAddress } from "../tracker/places";
import { localDate, relative } from "../tracker/srs";

// Everything to practice, for when you're signed in: problems, drills and patterns
export async function loadPractice() {
  const quiet = { quiet: true };
  const [{ problems = {} }, custom, catalog, list] = await Promise.all([api.getProblems(quiet), api.getPatterns(quiet), loadCatalog(), loadPatternList()]);
  const { entries, patterns } = mergePatterns(list, custom, problems, catalog);
  const today = localDate();
  const when = (rec) => rec && (rec.mastered ? "mastered" : rec.next <= today ? "review due" : `next ${relative(rec.next, today)}`);

  const listed = new Set(entries.map((p) => p.id));
  const all = [...entries, ...catalog.all().filter((p) => !listed.has(p.id))].map((p) => ({ ...p, rec: problems[p.id] }));
  all.sort((a, b) => Boolean(b.rec) - Boolean(a.rec)); // the ones you've done first
  const size = new Map();
  for (const p of entries) size.set(p.pattern, (size.get(p.pattern) || 0) + 1);

  return [
    {
      id: "problems", label: "Problems", entries: all.map((p) => ({
        key: `problem/${p.id}`, title: p.title, detail: when(p.rec) || p.pattern, words: `${p.pattern} ${p.id} ${levelName(p)} leetcode neetcode`, color: colorOf(p),
        href: `${addressOf(p.rec ? "items" : "patterns")}#${encodeURIComponent(p.id)}`,
      })),
    },
    {
      id: "drills", label: "Drills", entries: DRILLS.map((d) => ({
        key: `drill/${d.id}`, title: d.title, detail: when(problems[d.id]) || `${d.langLabel}, ${d.minutes} min`, words: `${d.num} ${d.langLabel} drill`, color: colorOf(d), href: drillUrl(d.id),
      })),
    },
    {
      id: "patterns", label: "Patterns", entries: patterns.filter((name) => size.has(name)).map((name) => ({
        key: `pattern/${name}`, title: name, detail: `${size.get(name)} problem${size.get(name) === 1 ? "" : "s"}`, words: "pattern", color: "gray", href: patternAddress(name),
      })),
    },
  ];
}
