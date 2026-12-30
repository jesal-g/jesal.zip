import { useSyncExternalStore } from "react";
import { APP_WINDOWS, HOME_WINDOWS, appFor } from "./apps";
import { moves } from "./motion";
import { currentUrl, onNavigate, useUrl } from "./router";

// What every window is doing. Kept in this tab's storage, so it survives a reload and a new visit
// starts tidy. A window is:
//   open   on the desktop or in the dock; false once it's closed
//   min    minimized
//   max    expanded to fill the browser
//   box    {x, y, w, h} after you move or resize it; null means its usual place (layout.js)
//   z      higher is closer to the front
//   url    apps only: the address it was last on, so it comes back to the same recipe or drill
//   live   apps only: started since the page loaded. Not kept over a reload, so only the app you're on loads
const KEY = "jesal.zip/windows/v1";
const BLANK = { open: false, min: false, max: false, box: null, z: 0, url: null, live: false };

function load() {
  const list = {};
  let saved = {};
  try {
    saved = JSON.parse(sessionStorage.getItem(KEY)) || {};
  } catch {
    // No storage, or something unreadable in it: start fresh
  }
  HOME_WINDOWS.forEach((id, i) => (list[id] = { ...BLANK, open: true, z: HOME_WINDOWS.length - i, ...saved[id] }));
  APP_WINDOWS.forEach((id) => (list[id] = { ...BLANK, ...saved[id], live: false }));
  return list;
}

let list = load();
const listeners = new Set();
const subscribe = (fn) => {
  listeners.add(fn);
  return () => listeners.delete(fn);
};

function set(changes) {
  list = { ...list };
  for (const [id, change] of Object.entries(changes)) list[id] = { ...list[id], ...change };
  try {
    sessionStorage.setItem(KEY, JSON.stringify(list));
  } catch {
    // Private browsing: windows just start in their usual places next time
  }
  listeners.forEach((fn) => fn());
}

const top = () => Math.max(...Object.values(list).map((w) => w.z));

// When each window last came up, and whether that was out of the dock, for its motion (useWindowMotion.js)
export const came = {};
export const CLOSING = 120; // ms

export function openWindow(id, url) {
  const { open, min } = list[id];
  if (!open || min) came[id] = { at: performance.now(), dock: open };
  set({ [id]: { open: true, min: false, live: true, z: top() + 1, ...(url ? { url } : {}) } });
}
// It counts as closed right away. What's in it goes once it has faded out, unless you've opened it again by then
export function closeWindow(id) {
  set({ [id]: { open: false, min: false } });
  const empty = () => !list[id].open && set({ [id]: { max: false, live: false, url: null } });
  if (moves()) setTimeout(empty, CLOSING + 30);
  else empty();
}
export const minimizeWindow = (id) => set({ [id]: { min: true } });
export const toggleExpand = (id) => set({ [id]: { max: !list[id].max, z: top() + 1 } });
export const placeWindow = (id, box) => set({ [id]: { box, max: false } });
export const raiseWindow = (id) => {
  if (list[id].z < top()) set({ [id]: { z: top() + 1 } });
};

export const useWindows = () => useSyncExternalStore(subscribe, () => list);
export const useWindow = (id) => useWindows()[id];

// Whether home has been on screen. If you landed on another page, there's nothing behind it yet
let homeSeen = false;
export const useHomeSeen = () => useSyncExternalStore(subscribe, () => homeSeen);

// The address decides which app is in front. Home puts the apps away; they keep what they were doing.
function follow(url) {
  const app = appFor(new URL(url, window.location.href).pathname);
  if (app === "home") homeSeen = true;
  if (app === "home") set(Object.fromEntries(APP_WINDOWS.filter((id) => list[id].open).map((id) => [id, { min: true }])));
  else if (app) openWindow(app, url);
}
onNavigate(follow);
// After a reload only the app in the address opens by itself. The others wait until you go to them.
set(Object.fromEntries(APP_WINDOWS.map((id) => [id, { min: list[id].open }])));
follow(currentUrl());
for (const id in came) delete came[id]; // what you landed on is just there

// The window you're using: the app in the address, or on home whichever file is on top
function frontOf(windows, url) {
  const app = appFor(new URL(url, window.location.href).pathname);
  if (app !== "home") return app;
  return HOME_WINDOWS.filter((id) => windows[id].open && !windows[id].min).sort((a, b) => windows[b].z - windows[a].z)[0] || null;
}
// Timers and videos stop, and saved data is read again, by this
export const useFront = () => frontOf(useWindows(), useUrl());
export const useIsFront = (id) => useFront() === id;
