import { useSyncExternalStore } from "react";
import { appFor } from "./apps";

// The site is one app, so moving between pages swaps windows and never reloads the desktop.
// Plain <a href="/tracker"> links work: clicks on them are caught at the bottom of this file.

const read = () => window.location.pathname + window.location.search + window.location.hash;
const listeners = new Set();
let url = read();

function changed() {
  url = read();
  listeners.forEach((fn) => fn(url));
}

export const currentUrl = () => url;
export function onNavigate(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export const useUrl = () => useSyncExternalStore(onNavigate, currentUrl);

// replace: true changes the address without adding a step for the browser's back button
export function navigate(to, { replace = false } = {}) {
  const next = new URL(to, window.location.href);
  if (next.origin !== window.location.origin || !appFor(next.pathname)) return window.location.assign(next.href);
  const path = next.pathname + next.search + next.hash;
  if (path !== read()) window.history[replace ? "replaceState" : "pushState"](null, "", path);
  return changed();
}

window.addEventListener("popstate", changed); // back, forward
window.addEventListener("hashchange", changed);

document.addEventListener("click", (e) => {
  if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const link = e.target.closest?.("a[href]");
  if (!link || (link.target && link.target !== "_self") || link.hasAttribute("download")) return;
  const to = new URL(link.href, window.location.href);
  if (to.origin !== window.location.origin || !appFor(to.pathname)) return;
  e.preventDefault();
  navigate(to.href);
});
