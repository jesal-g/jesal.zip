import { useLayoutEffect, useRef, useState } from "react";
import { EASE, moves } from "./motion";
import { CLOSING, came } from "./windows";

// How a window opens, closes, expands, and slides into its icon in the dock and back out. What a window is doing (windows.js) changes right away and
// the motion only catches up, so a click is never lost. In the middle of a motion the next one starts from
// where the window is on screen.
const HERE = { transform: "none", opacity: 1 };
const SMALL = { transform: "scale(0.95)", opacity: 0 }; // just opened, or closed
const DOCK = 220; // ms
const EXPAND = 220;
const OPEN = 200;

// A window at `spot`, drawn from where it really is
const at = (spot, real, opacity) => ({
  transform: `translate(${spot.left + spot.width / 2 - real.left - real.width / 2}px, ${spot.top + spot.height / 2 - real.top - real.height / 2}px) scale(${spot.width / real.width}, ${spot.height / real.height})`,
  opacity,
});

// Its icon in the dock, as flat as the window is. While the dock is hidden below the screen: where it's about to be
function atIcon(icon, real) {
  const spot = icon?.getBoundingClientRect();
  if (!spot) return HERE;
  const below = Math.max(0, spot.bottom - window.innerHeight + 8);
  const height = (real.height * spot.width) / real.width;
  return at({ left: spot.left, width: spot.width, height, top: spot.top - below + (spot.height - height) / 2 }, real, 0.2);
}

// box: the window's element. iconOf(): its icon.
// leaving comes back true while it's closed or put away but still on its way. Call resizing() right before it's
// expanded or put back
export function useWindowMotion(box, id, win, iconOf) {
  const shown = win.open && !win.min;
  const [was, setWas] = useState(shown);
  const [leaving, setLeaving] = useState(false);
  if (was !== shown) {
    setWas(shown);
    setLeaving(!shown && moves());
  }
  const run = useRef(null);
  const before = useRef(false);
  const size = useRef(null); // where it was before it was expanded or put back

  // Stops what's moving. Says what it looked like then, and where it really is
  const stop = () => {
    const spot = run.current && box.current.getBoundingClientRect();
    const { opacity } = getComputedStyle(box.current);
    run.current?.cancel();
    run.current = null;
    const real = box.current.getBoundingClientRect();
    return { real, now: spot && at(spot, real, opacity) };
  };
  // done: how far along it already is, in ms
  const play = (from, to, ms, done = 0) => {
    // One that's leaving stays as small as it got until it's hidden, or it would flash at full size for a moment
    const motion = box.current.animate([from, to], { duration: ms, easing: EASE, fill: to === HERE ? "none" : "forwards" });
    motion.currentTime = done;
    run.current = motion;
    motion.onfinish = () => {
      // Only one that's leaving says it's done. Saying it after opening too would cut the next minimize short
      if (to === HERE) run.current = null;
      else setLeaving(false);
    };
  };

  useLayoutEffect(() => {
    box.current.inert = leaving; // you can already use what's behind it
    const old = size.current;
    size.current = null;
    if (!shown && !leaving) stop(); // it's hidden now
    if (before.current === shown) {
      if (old && moves()) play(at(old, stop().real, 1), HERE, EXPAND);
      return;
    }
    before.current = shown;
    const { real, now } = stop();
    if (!moves()) return;
    if (shown) {
      // A page that loads can swap one window for another while it's coming up. The new one carries on from there
      const { at: start, dock } = came[id] || { at: -Infinity };
      const [from, ms] = dock ? [atIcon(iconOf(), real), DOCK] : [SMALL, OPEN];
      const done = performance.now() - start;
      if (done < ms) play(now || from, HERE, ms, now ? 0 : done);
    } else if (leaving) play(now || HERE, win.open ? atIcon(iconOf(), real) : SMALL, win.open ? DOCK : CLOSING);
  });

  return { leaving, resizing: () => (size.current = box.current.getBoundingClientRect()) };
}
