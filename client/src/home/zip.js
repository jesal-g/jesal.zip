import { useSyncExternalStore } from "react";
import { appFor } from "../desktop/apps";

// Opening the zip, in seconds. About one second from the click to something you can read.
export const UNZIP = 0.7;
export const FADE = 0.3;

// Whether it's been opened. Kept in this tab's storage, so a reload stays open and a new visit starts zipped.
const KEY = "jesal.zip/unzipped";
let open = appFor(window.location.pathname) !== "home"; // you landed on another page first
try {
  open = open || sessionStorage.getItem(KEY) === "yes";
} catch {
  // No storage: a reload starts zipped
}
export const isUnzipped = () => open;
const listeners = new Set();
export const useUnzipped = () =>
  useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, isUnzipped);
export function setUnzipped() {
  open = true;
  try {
    sessionStorage.setItem(KEY, "yes");
  } catch {
    // Same
  }
  listeners.forEach((fn) => fn());
}
if (open) setUnzipped();
