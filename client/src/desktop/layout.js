import { useSyncExternalStore } from "react";
import { APP_WINDOWS } from "./apps";

// Where windows go when you haven't moved them, and how moved ones are kept on screen.
export const GAP = 16;
export const TITLE_BAR = 28;
const PHONE = 640; // narrower than this, windows are full screen and stack

const read = () => ({ w: window.innerWidth, h: window.innerHeight, phone: window.innerWidth < PHONE });
let size = read();
const listeners = new Set();
window.addEventListener("resize", () => {
  size = read();
  listeners.forEach((fn) => fn());
});
export const useDesktopSize = () =>
  useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => size
  );

const between = (n, low, high) => Math.min(Math.max(n, low), Math.max(low, high));

// The usual place of each window. Apps use everything; the files on home share the space.
export function usualBox(id, { w, h }) {
  const all = { x: GAP, y: GAP, w: w - 2 * GAP, h: h - 2 * GAP };
  if (APP_WINDOWS.includes(id)) return all;
  const col = (all.w - GAP) / 2;
  const row = (all.h - GAP) / 2;
  if (id === "readme") return { x: GAP, y: GAP, w: col, h: row };
  if (id === "photo") return { x: GAP, y: 2 * GAP + row, w: col, h: row };
  return { x: 2 * GAP + col, y: GAP, w: col, h: all.h };
}

// A window you placed, made to fit the browser it's in now. The saved box isn't changed, so making the
// browser bigger again puts the window back.
export function fitBox(box, { w, h }) {
  const width = Math.min(box.w, w - 2 * GAP);
  const height = Math.min(box.h, h - 2 * GAP);
  const reach = 160; // this much of the title bar always stays where you can grab it
  return {
    w: width,
    h: height,
    x: between(box.x, reach - width, w - reach),
    y: between(box.y, 0, h - TITLE_BAR - GAP),
  };
}
