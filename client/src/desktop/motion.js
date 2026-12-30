import { useSyncExternalStore } from "react";

// True for people who ask their device for less motion. They get no zip, shrink, fade or moving background.
const wish = window.matchMedia("(prefers-reduced-motion: reduce)");
export const calm = () => wish.matches;

// Starts fast and settles, so it answers you right away. Everything that moves uses it
export const EASE = "cubic-bezier(0.23, 1, 0.32, 1)";

// Whether to move things now. What you do from the keyboard you do often, so it's just there
let keys = false;
document.addEventListener("keydown", () => (keys = true), true);
document.addEventListener("pointerdown", () => (keys = false), true);
export const moves = () => !calm() && !keys;
export const useCalm = () =>
  useSyncExternalStore((fn) => {
    wish.addEventListener("change", fn);
    return () => wish.removeEventListener("change", fn);
  }, calm);
