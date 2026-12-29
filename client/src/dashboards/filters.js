// A dashboard's groups of tags come from its template, plus "My tags": any tag on a post that the
// template doesn't know. Nothing else needs to be stored for those. ui/filters.js does the filtering.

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
