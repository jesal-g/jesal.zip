import { useSyncExternalStore } from "react";
import * as api from "../tracker/api";
import { APP_WINDOWS } from "./apps";

// Who's signed in, for the whole desktop. The cookie that decides it can't be read from here, so the last
// answer is remembered in the browser: what's shown is right from the start, and then checked.
const KEY = "jesal.zip/signed-in";
const remembered = () => {
  try {
    return localStorage.getItem(KEY) === "yes";
  } catch {
    return false;
  }
};

// signedIn: as far as we know. counts: one per app; when it goes up, the desktop starts that app over.
let state = { signedIn: remembered(), counts: Object.fromEntries(APP_WINDOWS.map((id) => [id, 0])) };
const listeners = new Set();
function set(change) {
  state = { ...state, ...change };
  try {
    if (state.signedIn) localStorage.setItem(KEY, "yes");
    else localStorage.removeItem(KEY);
  } catch {
    // Private browsing: it's asked again on the next page load
  }
  listeners.forEach((fn) => fn());
}
export const useSession = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => state
  );

const startOver = (but) => Object.fromEntries(APP_WINDOWS.map((id) => [id, state.counts[id] + (id === but ? 0 : 1)]));

// by: the app you signed in from, which carries on by itself
export const signedIn = (by) => set({ signedIn: true, counts: startOver(by) });
export async function signOut() {
  await api.logout().catch(() => {});
  set({ signedIn: false, counts: startOver() });
}

api.getSession().then((s) => s.authed !== state.signedIn && set({ signedIn: s.authed })).catch(() => {});
