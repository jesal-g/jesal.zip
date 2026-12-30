// How search decides what fits and what comes first. An entry has a `title`, and `words` it can also be found by.
export const plain = (text) => String(text).normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const wordsOf = (query) => plain(query).split(/[\s,]+/).filter(Boolean);

// Every word you type has to be somewhere. Then the closer it is to the name, the higher:
//   5  it's the name
//   4  the name starts with what you typed      2  they're all in the name
//   3  each is the start of a word in the name  1  it's in something else about it
function score(entry, words, whole) {
  const { name, all } = (entry.plain ||= { name: plain(entry.title), all: plain(`${entry.title} ${entry.words || ""}`) });
  if (!words.every((w) => all.includes(w))) return 0;
  if (name === whole) return 5;
  if (name.startsWith(whole)) return 4;
  if (!words.every((w) => name.includes(w))) return 1;
  return words.every((w) => name.startsWith(w) || name.split(/[^\p{L}\p{N}+]+/u).some((part) => part.startsWith(w))) ? 3 : 2;
}

// groups: [{id, label, entries}] -> [{id, label, entries, total}], only the ones with something in them.
// The group with the best match is first; groups that are as good keep their order.
export function find(groups, query, most = 6) {
  const words = wordsOf(query);
  if (!words.length) return [];
  const whole = words.join(" ");
  return groups
    .map((g) => {
      const hits = g.entries.map((entry) => [score(entry, words, whole), entry]).filter(([n]) => n).sort((a, b) => b[0] - a[0]);
      return { ...g, best: hits[0]?.[0] || 0, total: hits.length, entries: hits.slice(0, most).map(([, entry]) => entry) };
    })
    .filter((g) => g.total)
    .sort((a, b) => b.best - a.best);
}
