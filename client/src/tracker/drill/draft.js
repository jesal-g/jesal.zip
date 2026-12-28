// Unfinished code and time spent, kept in this browser so a reload doesn't lose them.
const key = (id) => `jesal.zip/drill/${id}`;

export function loadDraft(id) {
  try {
    const d = JSON.parse(localStorage.getItem(key(id)));
    if (typeof d?.code === "string") return { code: d.code, seconds: Number(d.seconds) || 0 };
  } catch {
    // no draft, or storage is off
  }
  return { code: "", seconds: 0 };
}

export function saveDraft(id, draft) {
  try {
    if (draft.code.trim()) localStorage.setItem(key(id), JSON.stringify(draft));
    else localStorage.removeItem(key(id));
  } catch {
    // storage is off; the page still works
  }
}

export const clearDraft = (id) => saveDraft(id, { code: "", seconds: 0 });
