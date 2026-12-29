import { useSyncExternalStore } from "react";
import { APP_WINDOWS } from "./apps";

// Where windows go when you haven't moved them, and how moved ones are kept on screen.
export const GAP = 16;
export const TITLE_BAR = 28;
export const MENU = 28; // the bar across the top
export const PHONE_MENU = 44;
const DOCK = 88; // windows stop this far from the bottom, so the dock never covers one
export const PHONE_DOCK = "calc(62px + env(safe-area-inset-bottom, 0px))";
const ICONS = 136; // the icons down the right side of home
export const PAGE = 880; // the widest the resume is drawn. Wider is harder to read, and its window is no wider either
const ROOMY = 1400; // from here on, apps leave some desktop showing on each side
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

// The smallest you can make a window
const SMALLEST = { readme: [260, 260], photo: [160, 188], resume: [280, 240] };
export const smallest = (id) => SMALLEST[id] || [360, 320];

// The usual place of each window. Apps sit in the middle with some desktop on each side, or on a smaller screen
// use everything. The files on home share the space left of the icons with the two cards, "reviews" and "recipe":
// README over a photo and the reviews on the left, the resume over the recipe on the right. Without reviews, which is
// what a visitor sees, the recipe goes there instead and the resume all the way down.
//   cards  which cards there are, {reviews, recipe} (home/news.js). null comes back for a card there's no room for
export function usualBox(id, { w, h }, cards = {}) {
  const all = { x: GAP, y: MENU + GAP, w: w - 2 * GAP, h: h - MENU - GAP - DOCK };
  if (APP_WINDOWS.includes(id)) {
    const side = w < ROOMY ? GAP : Math.round(between((w - 900) * 0.13, ICONS + 4, 320)); // clear of the icons
    return { ...all, x: side, w: w - 2 * side };
  }
  all.w = w - GAP - ICONS;
  if (w < 1000) return stacked(id, all, cards);
  const beside = cards.reviews ? "reviews" : cards.recipe ? "recipe" : null; // next to the photo
  const under = cards.reviews && cards.recipe; // the recipe under the resume
  const left = Math.round(between(all.w * 0.444, 420, 760));
  const page = Math.min(PAGE, all.w - GAP - left);
  const x = all.x + Math.round((all.w - left - GAP - page) / 2); // all of it together in the middle
  const low = Math.round(between(all.h * 0.406, 190, 380));
  // README keeps enough above it for everything in it; its name grows with its width
  const bottom = Math.min(low, Math.max(170, all.h - GAP - Math.round(250 + left * 0.23)));
  const photo = beside ? Math.round(left * 0.406) : left;
  const row = { ...all, y: all.y + all.h - bottom, h: bottom };
  const strip = Math.round(between(all.h * 0.26, 140, 240));
  if (id === "readme") return { ...all, x, w: left, h: all.h - GAP - bottom };
  if (id === "photo") return { ...row, x, w: photo };
  if (id === beside) return { ...row, x: x + photo + GAP, w: left - GAP - photo };
  if (id === "recipe") return under ? { ...all, x: x + left + GAP, w: page, y: all.y + all.h - strip, h: strip } : null;
  if (id === "reviews") return null;
  return { ...all, x: x + left + GAP, w: page, h: under ? all.h - GAP - strip : all.h };
}

// A narrow screen: README beside the photo, the resume under them, and the cards at the bottom when it's tall enough
function stacked(id, all, cards) {
  const names = ["reviews", "recipe"].filter((name) => cards[name]);
  const room = names.length > 0 && all.h >= 700;
  const row = room ? 190 : 0;
  const top = Math.round(between(all.h * 0.4, 300, room ? 340 : 420));
  const photo = Math.round(Math.min(all.w * 0.4, (top - TITLE_BAR) * 0.8));
  if (id === "readme") return { ...all, w: all.w - GAP - photo, h: top };
  if (id === "photo") return { ...all, x: all.x + all.w - photo, w: photo, h: top };
  if (id === "resume") {
    const page = Math.min(PAGE, all.w);
    return { ...all, x: all.x + Math.round((all.w - page) / 2), w: page, y: all.y + top + GAP, h: all.h - GAP - top - (room ? row + GAP : 0) };
  }
  if (!room || !names.includes(id)) return null;
  const each = Math.round((all.w - GAP * (names.length - 1)) / names.length);
  return { x: all.x + names.indexOf(id) * (each + GAP), y: all.y + all.h - row, w: each, h: row };
}

// A window you placed, made to fit the browser it's in now. The saved box isn't changed, so making the
// browser bigger again puts the window back.
export function fitBox(box, { w, h }) {
  const width = Math.min(box.w, w - 2 * GAP);
  const height = Math.min(box.h, h - MENU - 2 * GAP);
  const reach = 160; // this much of the title bar always stays where you can grab it
  return {
    w: width,
    h: height,
    x: between(box.x, reach - width, w - reach),
    y: between(box.y, MENU, h - TITLE_BAR - DOCK),
  };
}

// The box after dragging an edge or corner. edge: any of n, s, e, w together, like "se".
// dx, dy: how far the pointer has moved. The opposite edge stays where it is.
export function resizeBox(box, edge, dx, dy, [minW, minH], { w, h }) {
  const right = box.x + box.w;
  const bottom = box.y + box.h;
  const next = { ...box };
  if (edge.includes("e")) next.w = between(box.w + dx, minW, w - Math.max(box.x, 0));
  if (edge.includes("s")) next.h = between(box.h + dy, minH, h - box.y);
  if (edge.includes("w")) {
    next.x = between(box.x + dx, 0, right - minW);
    next.w = right - next.x;
  }
  if (edge.includes("n")) {
    next.y = between(box.y + dy, MENU, bottom - minH);
    next.h = bottom - next.y;
  }
  return next;
}
