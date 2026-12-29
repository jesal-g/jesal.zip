// What you've typed is kept in this browser until you save or cancel, so a locked phone or a
// closed tab halfway through cooking doesn't lose it.
const draftKey = (slug, id) => `insta:draft:${slug}:${id}`;
export function readDraft(slug, id) {
  try {
    return JSON.parse(localStorage.getItem(draftKey(slug, id)));
  } catch {
    return null;
  }
}
export function keepDraft(slug, id, draft) {
  try {
    if (draft) localStorage.setItem(draftKey(slug, id), JSON.stringify(draft));
    else localStorage.removeItem(draftKey(slug, id));
  } catch {
    // Private browsing: no draft, the editor still works
  }
}
