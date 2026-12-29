import { useSyncExternalStore } from "react";
import * as api from "../tracker/api";
import { PRIVATE, appFor } from "./apps";
import { finish } from "./notify";
import { navigate } from "./router";
import { closeWindow } from "./windows";

// Who's signed in, for the whole desktop and every open tab. The cookie that decides it can't be read from
// here, so the last answer is remembered in the browser: what's shown is right from the start, and then checked.
const KEY = "jesal.zip/signed-in";
const remember = (value) => {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    // Private browsing: it's asked again on the next page load
  }
};
const remembered = () => {
  try {
    return localStorage.getItem(KEY) === "yes";
  } catch {
    return false;
  }
};

//   signedIn  as far as we know
//   checked   the server has answered since the page loaded
//   lapsed    the sign-in ran out while you were using something. What you had open stays as it was
//   asking    the sign-in window is up
//   setUp     false when the server has no database or login secrets
//   turn      goes up when you sign in; an app reads its data again
//   visit     goes up when you sign out; an app starts over
//   stuck     signing out didn't reach the server, so you still are
let state = { signedIn: remembered(), checked: false, lapsed: false, asking: false, setUp: true, turn: 0, visit: 0, stuck: false };
const listeners = new Set();
function set(change) {
  state = { ...state, ...change };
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

const isIn = () => set({ signedIn: true, checked: true, lapsed: false, asking: false, stuck: false, turn: state.turn + 1 });
function isOut() {
  if (PRIVATE.includes(appFor(window.location.pathname))) navigate("/");
  PRIVATE.forEach(closeWindow);
  set({ signedIn: false, checked: true, lapsed: false, asking: false, stuck: false, visit: state.visit + 1 });
}

export const askToSignIn = () => set({ asking: true });
export const stopAsking = () => set({ asking: false });
export function signedIn() {
  remember("yes");
  isIn();
}
export async function signOut() {
  try {
    await finish(); // what you just removed, while it still can be
    await api.logout();
  } catch {
    return set({ stuck: true });
  }
  remember("no");
  return isOut();
}

// Something was refused because you aren't signed in
api.whenRefused(() => {
  const lapsed = state.lapsed || (state.signedIn && state.checked);
  if (state.signedIn) remember("ran out"); // not "no": other tabs would close what you have open there
  set({ signedIn: false, checked: true, lapsed, asking: true });
});

// Signing in or out in another tab
window.addEventListener("storage", (e) => {
  if (e.key !== KEY) return;
  if (e.newValue === "yes" && !state.signedIn) isIn();
  if (e.newValue === "no") isOut();
});

api.getSession().then(
  (s) => {
    remember(s.authed ? "yes" : "ran out");
    if (!state.checked) set({ signedIn: s.authed, checked: true, setUp: s.configured });
  },
  () => set({ checked: true })
);
