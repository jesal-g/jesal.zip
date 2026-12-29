import { useSyncExternalStore } from "react";
import { APP_WINDOWS } from "./apps";

// Signing in or out in one app has to reach the others, or a window behind it would go on showing
// what it had. Each app has a count that goes up when that happens somewhere else; the desktop uses
// it as the app's key, which starts the app over.
let counts = Object.fromEntries(APP_WINDOWS.map((id) => [id, 0]));
const listeners = new Set();

// by: the app you signed in or out of
export function sessionChanged(by) {
  counts = Object.fromEntries(APP_WINDOWS.map((id) => [id, counts[id] + (id === by ? 0 : 1)]));
  listeners.forEach((fn) => fn());
}
export const useSessionCounts = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => counts
  );
