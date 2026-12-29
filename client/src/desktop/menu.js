import { useEffect, useRef, useSyncExternalStore } from "react";
import { appFor } from "./apps";
import { currentUrl, navigate } from "./router";

// What the menu bar offers for each app. An app says how to do one with useCommand(app, name, fn).
//   to    where it happens. From anywhere else you're taken there first
//   else  it only shows while the app can do it
const TRACKER = [
  { app: "tracker", name: "log", label: "Log an attempt", to: "/tracker#log-attempt" },
  { app: "tracker", name: "neetcode", label: "Check NeetCode", to: "/tracker" },
];
const MENUS = {
  home: [{ app: "home", name: "resume", label: "Open resume" }],
  tracker: TRACKER,
  drill: TRACKER,
  dashboards: [
    { app: "dashboards", name: "add", label: "Add a link" },
    { app: "dashboards", name: "import", label: "Import a file" },
  ],
};

let ready = {}; // "app/name" -> fn
let waiting = null; // asked for before its app was there
const listeners = new Set();
const here = () => appFor(new URL(currentUrl(), window.location.href).pathname);

function set(next) {
  ready = next;
  listeners.forEach((fn) => fn());
}
const useReady = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => ready
  );

// fn: null while it can't be done, for example before you've signed in
export function useCommand(app, name, fn) {
  const newest = useRef(fn);
  newest.current = fn;
  const can = Boolean(fn);
  useEffect(() => {
    if (!can) return;
    const key = `${app}/${name}`;
    set({ ...ready, [key]: () => newest.current() });
    if (waiting === key && here() === app) newest.current();
    if (waiting === key) waiting = null;
    return () => {
      const rest = { ...ready };
      delete rest[key];
      set(rest);
    };
  }, [app, name, can]);
}

export const useMenu = (app) => {
  const can = useReady();
  return (MENUS[app] || []).filter((item) => item.to || can[`${item.app}/${item.name}`]);
};

export function choose({ app, name, to }) {
  const key = `${app}/${name}`;
  waiting = null;
  if (here() === app) return ready[key]?.();
  if (ready[key]) {
    navigate(to);
    return setTimeout(() => ready[key]?.(), 50); // once its window is on screen
  }
  waiting = key;
  return navigate(to);
}
