import { useSyncExternalStore } from "react";

// True for people who ask their device for less motion. They get no zip, shrink, fade or moving background.
const wish = window.matchMedia("(prefers-reduced-motion: reduce)");
export const calm = () => wish.matches;
export const useCalm = () =>
  useSyncExternalStore((fn) => {
    wish.addEventListener("change", fn);
    return () => wish.removeEventListener("change", fn);
  }, calm);
