import { useSyncExternalStore } from "react";

// Notices: the short messages in the top right that say something was saved, added, removed or didn't work.
// Call notify() from anywhere; Notices.jsx shows them. For something to know that stays in the page, use ui/Message.jsx.

//   notices  what's up now, newest first
//   leaving  names of things that are taken away but can still come back (removeLater)
let state = { notices: [], leaving: new Set() };
const listeners = new Set();
const set = (change) => {
  state = { ...state, ...change };
  listeners.forEach((fn) => fn());
};
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};
export const useNotices = () => useSyncExternalStore(subscribe, () => state.notices);
// Hide these while you can still undo: `leaving.has("post/recipes/abc")`
export const useLeaving = () => useSyncExternalStore(subscribe, () => state.leaving);

const MOST = 3;
let count = 0;

//   tone    "bad" when something didn't work
//   undo    puts it back. Shows an Undo button, and the notice stays longer
//   commit  runs once the notice is gone without Undo
//   about   what it's about. A newer notice about the same thing takes its place
export function notify(text, { tone = "note", undo, commit, about } = {}) {
  const old = about && state.notices.find((n) => n.about === about);
  const next = { id: ++count, text, tone, undo, commit, about };
  const all = [next, ...state.notices.filter((n) => n !== old)];
  set({ notices: all.slice(0, MOST) });
  [old, ...all.slice(MOST)].forEach((n) => n?.commit?.());
}

const take = (id) => {
  const notice = state.notices.find((n) => n.id === id);
  if (notice) set({ notices: state.notices.filter((n) => n !== notice) });
  return notice;
};
export const dismiss = (id) => take(id)?.commit?.();
export const undoNotice = (id) => take(id)?.undo?.();

// Takes something away on screen right now, and really removes it once the notice is gone. Some things can't be
// brought back after that, like the stored video of a post.
//   name  for `leaving`, so whatever lists it can hide it
//   send  removes it for good, () => promise. It has to survive the page closing (tracker/api.js uses keepalive)
//   done  it's gone. Take it out of what you have
//   undo  anything else to put back
export function removeLater(name, text, { send, done, undo }) {
  const hide = (on) => {
    const leaving = new Set(state.leaving);
    leaving[on ? "add" : "delete"](name);
    set({ leaving });
  };
  hide(true);
  notify(text, {
    about: name,
    undo: () => {
      hide(false);
      undo?.();
    },
    commit: async () => {
      try {
        await send();
        done?.();
      } catch (e) {
        notify(`Not removed: ${e.message}`, { tone: "bad", about: name });
      }
      hide(false);
    },
  });
}

// Finish what's waiting: before signing out, when the page closes, and before adding something, because it could be
// the very thing you just removed
export async function finish() {
  const waiting = state.notices.filter((n) => n.commit);
  if (waiting.length) set({ notices: state.notices.filter((n) => !n.commit) });
  await Promise.all(waiting.map((n) => n.commit()));
  if (state.leaving.size) set({ leaving: new Set() });
}

// A reload can ask for the list again before the removal has arrived, so what was leaving stays hidden this once
const KEY = "jesal.zip/leaving";
try {
  state.leaving = new Set(JSON.parse(sessionStorage.getItem(KEY)) || []);
  sessionStorage.removeItem(KEY);
} catch {
  // storage is off
}
window.addEventListener("pagehide", () => {
  try {
    if (state.leaving.size) sessionStorage.setItem(KEY, JSON.stringify([...state.leaving]));
  } catch {
    // storage is off
  }
  finish();
});
