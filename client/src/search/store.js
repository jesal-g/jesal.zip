import { useSyncExternalStore } from "react";

// Whether the search box is up, and what it knows. Nothing is loaded until you open it the first time. After that
// it shows what it had right away and reads it again behind that, so something you just added is there too.
const BLANK = { posts: null, practice: null, loading: false, failed: [] };
let state = { open: false, ...BLANK };
let forWhom = null; // a visitor must never see what was read while you were signed in
let latest = 0;
const listeners = new Set();
const set = (change) => {
  state = { ...state, ...change };
  listeners.forEach((fn) => fn());
};
export const useSearch = () =>
  useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, () => state);

export const openSearch = () => set({ open: true });
export const closeSearch = () => set({ open: false });

export async function loadLists(signedIn) {
  if (forWhom !== signedIn) set(BLANK);
  forWhom = signedIn;
  const turn = ++latest;
  const failed = [];
  set({ loading: true });
  const read = async (name, load) => {
    try {
      const found = await load();
      if (turn === latest) set({ [name]: found });
    } catch {
      failed.push(name);
    }
  };
  await Promise.all([
    read("posts", async () => (await import("./posts")).loadPosts()),
    signedIn && read("practice", async () => (await import("./practice")).loadPractice()),
  ]);
  if (turn === latest) set({ loading: false, failed });
}
export function forgetLists() {
  latest++;
  forWhom = null;
  set({ open: false, ...BLANK });
}

// Cmd+K on a Mac, Ctrl+K everywhere else. In the drill editor those keys belong to the editor
const MAC = /Mac|iPhone|iPad/.test(window.navigator.platform);
export const KEYS = MAC ? "⌘K" : "Ctrl+K";
document.addEventListener("keydown", (e) => {
  if (e.key?.toLowerCase() !== "k" || e.shiftKey || e.altKey || (MAC ? !e.metaKey || e.ctrlKey : !e.ctrlKey || e.metaKey)) return;
  if (e.target.closest?.(".monaco-editor")) return;
  e.preventDefault();
  set({ open: !state.open });
});
