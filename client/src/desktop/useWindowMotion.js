import { useLayoutEffect, useRef, useState } from "react";
import { EASE, moves } from "./motion";

// How a window slides into its icon in the dock and back out. What a window is doing (windows.js) changes right away and
// the motion only catches up, so a click is never lost. In the middle of a motion the next one starts from
// where the window is on screen.
const HERE = { transform: "none", opacity: 1 };
const DOCK = 220; // ms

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

// box: the window's element. iconOf(): its icon. leaving comes back true while it's put away but still on its way
export function useWindowMotion(box, win, iconOf) {
  const shown = win.open && !win.min;
  const [was, setWas] = useState(shown);
  const [leaving, setLeaving] = useState(false);
  if (was !== shown) {
    setWas(shown);
    setLeaving(!shown && win.open && moves());
  }
  const run = useRef(null);
  const before = useRef(shown);

  // Stops what's moving. Says what it looked like then, and where it really is
  const stop = () => {
    const spot = run.current && box.current.getBoundingClientRect();
    const { opacity } = getComputedStyle(box.current);
    run.current?.cancel();
    run.current = null;
    const real = box.current.getBoundingClientRect();
    return { real, now: spot && at(spot, real, opacity) };
  };
  const play = (from, to, ms) => {
    const motion = box.current.animate([from, to], { duration: ms, easing: EASE });
    run.current = motion;
    motion.onfinish = () => {
      run.current = null;
      setLeaving(false);
    };
  };

  useLayoutEffect(() => {
    box.current.inert = leaving; // you can already use what's behind it
    if (before.current === shown) return;
    before.current = shown;
    const { real, now } = stop();
    if (!moves()) return;
    if (shown) play(now || atIcon(iconOf(), real), HERE, DOCK);
    else if (leaving) play(now || HERE, atIcon(iconOf(), real), DOCK);
  });

  return leaving;
}
