// The logic behind filters you can stack. Anything with a list of `tags` can be filtered.

// Picked tags of one group are "any of" (chicken or beef) or "all of" (high protein and quick)
export const fits = (item, groups, picked) =>
  groups.every((g) => {
    const want = g.tags.filter((t) => picked.has(t.id));
    if (!want.length) return true;
    return g.match === "any" ? want.some((t) => item.tags.includes(t.id)) : want.every((t) => item.tags.includes(t.id));
  });

// How many items you'd see after picking each tag, given everything else that's picked
export function tagCounts(items, groups, picked) {
  const counts = {};
  for (const g of groups) {
    const ownIds = new Set(g.tags.map((t) => t.id));
    const base = g.match === "any" ? new Set([...picked].filter((t) => !ownIds.has(t))) : picked;
    const pool = items.filter((it) => fits(it, groups, base));
    for (const t of g.tags) counts[t.id] = pool.filter((it) => it.tags.includes(t.id)).length;
  }
  return counts;
}

export function toggled(picked, id) {
  const next = new Set(picked);
  if (!next.delete(id)) next.add(id);
  return next;
}
