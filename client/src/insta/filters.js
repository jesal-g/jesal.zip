// The logic behind tag filters. Groups come from the dashboard's template, plus "My tags": any tag
// on a post that the template doesn't know. Nothing else needs to be stored for those.

const known = (template) => new Map((template.tags || []).flatMap((g) => g.tags).map((t) => [t.id, t.label]));
export const tagLabel = (template, id) => known(template).get(id) || id;

export function tagGroups(template, rows) {
  const ids = known(template);
  const mine = [...new Set(rows.flatMap((r) => r.tags))].filter((t) => !ids.has(t)).sort((a, b) => a.localeCompare(b));
  return [
    ...(template.tags || []),
    ...(mine.length ? [{ id: "mine", label: "My tags", match: "all", tags: mine.map((t) => ({ id: t, label: t })) }] : []),
  ];
}

// Picked tags of one group are "any of" (chicken or beef) or "all of" (high protein and quick)
export const fits = (post, groups, picked) =>
  groups.every((g) => {
    const want = g.tags.filter((t) => picked.has(t.id));
    if (!want.length) return true;
    return g.match === "any" ? want.some((t) => post.tags.includes(t.id)) : want.every((t) => post.tags.includes(t.id));
  });

// How many posts you'd see after picking each tag, given everything else that's picked
export function tagCounts(posts, groups, picked) {
  const counts = {};
  for (const g of groups) {
    const ownIds = new Set(g.tags.map((t) => t.id));
    const base = g.match === "any" ? new Set([...picked].filter((t) => !ownIds.has(t))) : picked;
    const pool = posts.filter((p) => fits(p, groups, base));
    for (const t of g.tags) counts[t.id] = pool.filter((p) => p.tags.includes(t.id)).length;
  }
  return counts;
}
