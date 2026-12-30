import { useSyncExternalStore } from "react";
import { APP_WINDOWS } from "./apps";

// Where windows go when you haven't moved them, and how moved ones are kept on screen.
export const GAP = 16;
export const BAR = 1.75; // rem. The menu bar across the top, and a title bar. They grow with the browser's text size
export const PHONE_MENU = "2.75rem";
const DOCK = 88; // windows stop this far from the bottom, so the dock never covers one
export const PHONE_DOCK = "calc(62px + env(safe-area-inset-bottom, 0px))";
const ICONS = 136; // the icons down the right side of home
export const PAGE = 880; // the widest the resume is drawn. Wider is harder to read, and its window is no wider either
const ROOMY = 1400; // from here on, apps leave some desktop showing on each side
const PHONE = 640; // narrower than this, windows are full screen and stack

//   bar  how tall the menu bar and a title bar are, in pixels
const read = () => ({ w: window.innerWidth, h: window.innerHeight, phone: window.innerWidth < PHONE, bar: Math.round(BAR * parseFloat(getComputedStyle(document.documentElement).fontSize)) });
let size = read();
const listeners = new Set();
const changed = () => {
  const now = read();
  if (Object.keys(now).every((key) => now[key] === size[key])) return;
  size = now;
  listeners.forEach((fn) => fn());
};
window.addEventListener("resize", changed);
// Nothing says when the text size changes, so this watches something as wide as one letter
const letter = document.createElement("div");
letter.style.cssText = "position:absolute;width:1rem;visibility:hidden";
document.documentElement.append(letter);
new ResizeObserver(changed).observe(letter);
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
// use everything. The files on home share the space left of the icons with the two cards, "reviews" and "recipe", and "playing":
// README over a photo and the reviews on the left, the resume over the recipe on the right. Without reviews, which is
// what a visitor sees, the recipe goes there instead and the resume all the way down.
//   cards  which cards there are, {reviews, recipe, playing} (home/news.js). null comes back for a card there's no room for
export function usualBox(id, { w, h, bar }, cards = {}) {
  const all = { x: GAP, y: bar + GAP, w: w - 2 * GAP, h: h - bar - GAP - DOCK };
  if (APP_WINDOWS.includes(id)) {
    const side = w < ROOMY ? GAP : Math.round(between((w - 900) * 0.13, ICONS + 4, 320)); // clear of the icons
    return { ...all, x: side, w: w - 2 * side };
  }
  all.w = w - GAP - ICONS;
  if (w < 1000) return stacked(id, all, cards, bar);
  const beside = cards.reviews ? "reviews" : cards.recipe ? "recipe" : null; // next to the photo
  const under = cards.reviews && cards.recipe; // the recipe under the resume
  const left = Math.round(between(all.w * 0.36, 420, 600));
  const page = Math.min(PAGE, all.w - GAP - left);
  const x = all.x + Math.round((all.w - left - GAP - page) / 2); // all of it together in the middle
  // Music is along the bottom of the left side, when there's room for all three
  // README is only as tall as what's in it needs; its name grows with its width. The row under it gets up to half
  const hello = Math.round(225 + left * 0.2);
  const rest = all.h - 2 * GAP - hello;
  const music = cards.playing && rest >= 330 ? Math.round(between(rest * 0.36, 130, 190)) : 0;
  const bottom = music ? rest - music : Math.round(between(rest + GAP, 170, Math.min(480, all.h * 0.5)));
  const photo = beside ? Math.round(left * 0.406) : left;
  const row = { ...all, y: all.y + all.h - bottom - (music ? music + GAP : 0), h: bottom };
  const strip = Math.round(between(all.h * 0.26, 140, 240));
  if (id === "readme") return { ...all, x, w: left, h: row.y - GAP - all.y };
  if (id === "playing") return music ? { ...all, x, w: left, y: all.y + all.h - music, h: music } : null;
  if (id === "photo") return { ...row, x, w: photo };
  if (id === beside) return { ...row, x: x + photo + GAP, w: left - GAP - photo };
  if (id === "recipe") return under ? { ...all, x: x + left + GAP, w: page, y: all.y + all.h - strip, h: strip } : null;
  if (id === "reviews") return null;
  return { ...all, x: x + left + GAP, w: page, h: under ? all.h - GAP - strip : all.h };
}

// A narrow screen: README beside the photo, the resume under them, and the cards at the bottom when it's tall enough
function stacked(id, all, cards, bar) {
  const names = ["reviews", "recipe"].filter((name) => cards[name]);
  const room = names.length > 0 && all.h >= 700;
  const row = room ? 190 : 0;
  const top = Math.round(between(all.h * 0.4, 300, room ? 340 : 420));
  const photo = Math.round(Math.min(all.w * 0.4, (top - bar) * 0.8));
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
export function fitBox(box, { w, h, bar }) {
  const width = Math.min(box.w, w - 2 * GAP);
  const height = Math.min(box.h, h - bar - 2 * GAP);
  const reach = 160; // this much of the title bar always stays where you can grab it
  return {
    w: width,
    h: height,
    x: between(box.x, reach - width, w - reach),
    y: between(box.y, bar, h - bar - DOCK),
  };
}

// The box after dragging an edge or corner. edge: any of n, s, e, w together, like "se".
// dx, dy: how far the pointer has moved. The opposite edge stays where it is.
export function resizeBox(box, edge, dx, dy, [minW, minH], { w, h, bar }) {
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
    next.y = between(box.y + dy, bar, bottom - minH);
    next.h = bottom - next.y;
  }
  return next;
}
