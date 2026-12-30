import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { EASE, moves, useCalm } from "../desktop/motion";
import { Dot } from "../ui/Tag";
import { tint } from "../ui/colors";
import { isWide, isYouTube, youtubeStill } from "./source";

const HOLD = 350; // ms a finger rests on a picture before it plays
const REST = 120; // ms a mouse does, so crossing the screen doesn't start them all

// Fades in over the still once it plays
const FADE = "pointer-events-none absolute inset-0 h-full w-full transition-opacity duration-150";

// A few seconds without sound. YouTube's plays in their own player, everything else is your saved copy
const Preview = ({ item, link }) => {
  const [playing, setPlaying] = useState(false);
  if (isYouTube(item)) {
    const id = item.id.slice(3);
    return (
      <iframe title={`Preview of ${item.title}`} tabIndex={-1} allow="autoplay; encrypted-media" referrerPolicy="strict-origin-when-cross-origin"
        onLoad={() => setPlaying(true)} src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&controls=0&playsinline=1&loop=1&playlist=${id}&rel=0`}
        className={`${FADE} bg-black ${playing ? "" : "opacity-0"}`} />
    );
  }
  if (!link?.clip) return null; // visitors only have the still
  return (
    <video src={link.clip} poster={link.still} autoPlay muted loop playsInline onPlaying={() => setPlaying(true)}
      className={`${FADE} object-cover ${playing ? "" : "opacity-0"}`} />
  );
};

const Still = ({ item, link, onGone }) => {
  const [tries, setTries] = useState(0);
  if (isYouTube(item)) {
    const src = youtubeStill(item, tries);
    // For a picture it doesn't have, YouTube sends a tiny gray one instead of an error
    const missing = (e) => e.currentTarget.naturalWidth <= 120 && setTries(tries + 1);
    return src && <img src={src} alt="" draggable={false} onError={() => setTries(tries + 1)} onLoad={missing} className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${!isWide(item) && tries ? "scale-[1.45]" : ""}`} />;
  }
  return link && <img src={link.still} alt="" draggable={false} onError={onGone} className="pointer-events-none absolute inset-0 h-full w-full object-cover" />;
};

const Picture = memo(function Picture({ item, color, fact, link, playing, want, see }) {
  const tile = useRef(null);
  const gone = useRef(false);
  const has = Boolean(item.video?.pictures || item.still); // still: what a visitor gets
  useEffect(() => {
    const watch = new IntersectionObserver(([entry]) => {
      see(item.id, entry.isIntersecting);
      if (entry.isIntersecting && has) want(item.id);
    }, { rootMargin: "400px" });
    watch.observe(tile.current);
    return () => {
      watch.disconnect();
      see(item.id, false);
    };
  }, [item.id, has, want, see]);
  const renew = () => {
    if (gone.current) return;
    gone.current = true;
    want(item.id, true);
  };
  return (
    <li className="[contain-intrinsic-size:auto_300px] [content-visibility:auto]">
      <button type="button" data-id={item.id} className="group block w-full select-none rounded-lg text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2 [-webkit-touch-callout:none]">
        <span ref={tile} className="relative block aspect-[4/5] overflow-hidden rounded-lg" style={{ background: tint(color) }}>
          <span aria-hidden="true" className="absolute inset-0 grid place-items-center p-3 text-center font-title uppercase leading-tight text-gray-900 [overflow-wrap:anywhere]">{item.title}</span>
          <Still key={link?.still} item={item} link={link} onGone={renew} />
          {playing && <Preview item={item} link={link} />}
        </span>
        <span className="mt-2 flex items-start gap-2">
          <Dot color={color} className="mt-1" />
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-sm leading-snug group-hover:underline">{item.title}</span>
            {fact && <span className="block text-small tabular-nums text-gray-600">{fact}</span>}
          </span>
        </span>
      </button>
    </li>
  );
});

// The picture a finger rests on, big. It grows out of the small one and goes back into it when you let go.
//   tile()  the small one, or nothing when it's gone
const Big = ({ item, link, color, open, tile, onGone }) => {
  const back = useRef(null);
  const picture = useRef(null);
  const runs = useRef([]);
  useLayoutEffect(() => {
    // From wherever it is on screen now, so letting go early turns it around
    const now = [getComputedStyle(back.current).opacity, getComputedStyle(picture.current).transform, getComputedStyle(picture.current).clipPath];
    const midway = runs.current.length > 0;
    runs.current.forEach((r) => r.cancel());
    const small = tile()?.getBoundingClientRect();
    if (!small || !moves()) return open ? undefined : onGone();
    const real = picture.current.getBoundingClientRect();
    const scale = small.width / real.width;
    const cut = Math.max(0, (real.height - small.height / scale) / 2); // the small one is less tall
    const there = { transform: `translate(${small.left + small.width / 2 - real.left - real.width / 2}px, ${small.top + small.height / 2 - real.top - real.height / 2}px) scale(${scale})`, clipPath: `inset(${cut}px 0px round ${8 / scale}px)` };
    const here = { transform: "none", clipPath: "inset(0px 0px round 12px)" };
    const how = { duration: open ? 200 : 150, easing: EASE, fill: "both" };
    const from = midway ? { transform: now[1], clipPath: now[2] } : there;
    runs.current = [
      back.current.animate([{ opacity: midway ? now[0] : 0 }, { opacity: open ? 1 : 0 }], how),
      picture.current.animate([from, open ? here : there], how),
    ];
    if (!open) runs.current[1].onfinish = onGone;
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const size = isWide(item) ? { width: "min(88cqw, 30rem)", aspectRatio: "16 / 9", minHeight: 200 } : { width: "min(72cqw, (100cqh - 5.5rem) * 9 / 16, 20rem)", aspectRatio: "9 / 16", minWidth: 200 };
  return (
    <div role="status" className="pointer-events-none absolute inset-0 z-20 grid place-content-center justify-items-center gap-3 overflow-hidden p-4 [container-type:size]">
      <div ref={back} className="absolute inset-0 bg-gray-900/80" />
      <div ref={picture} className="relative overflow-hidden rounded-xl" style={{ background: tint(color), ...size }}>
        <Still item={item} link={link} />
        <Preview item={item} link={link} />
      </div>
      <p className={`relative max-w-[72cqw] text-center text-sm text-white ${open ? "" : "opacity-0"}`}>{item.title}</p>
    </div>
  );
};

// Posts as pictures. One at a time plays a few seconds: the one under the mouse, or the one a finger rests on,
// which opens it bigger until you let go.
//   colorOf(item), factOf(item); empty: what to show when nothing matches
const Pictures = ({ items, colorOf, factOf, links, want, see, onOpen, label, empty }) => {
  const grid = useRef(null);
  const timer = useRef(0);
  const start = useRef(null); // where the finger went down
  const held = useRef(false); // letting go after a hold doesn't open the recipe
  const [playing, setPlaying] = useState(""); // under the mouse, or reached with the keyboard
  const [peek, setPeek] = useState(""); // under a finger
  const calm = useCalm();

  const stop = useCallback(() => {
    clearTimeout(timer.current);
    setPlaying("");
    setPeek("");
  }, []);
  useEffect(() => stop, [stop]);

  // The page mustn't scroll away under a finger that's holding a picture
  useEffect(() => {
    const el = grid.current;
    const still = (e) => peek && e.preventDefault();
    el.addEventListener("touchmove", still, { passive: false });
    return () => el.removeEventListener("touchmove", still);
  }, [peek]);

  const idAt = (e) => e.target.closest?.("button[data-id]")?.dataset.id;
  const later = (ms, fn) => {
    clearTimeout(timer.current);
    timer.current = setTimeout(fn, ms);
  };
  // One set of handlers for the whole grid, so the pictures don't redraw when one plays
  const hands = {
    onPointerOver: (e) => {
      const id = idAt(e);
      if (e.pointerType === "touch" || calm) return;
      if (!id) return stop();
      if (id !== playing) later(REST, () => setPlaying(id));
    },
    onPointerLeave: (e) => e.pointerType !== "touch" && stop(),
    onPointerDown: (e) => {
      const id = idAt(e);
      held.current = false;
      if (e.pointerType !== "touch" || !id || calm) return;
      start.current = [e.clientX, e.clientY];
      later(HOLD, () => {
        held.current = true;
        want(id);
        setPeek(id);
      });
    },
    onPointerMove: (e) => {
      if (e.pointerType !== "touch" || peek || !start.current) return;
      if (Math.hypot(e.clientX - start.current[0], e.clientY - start.current[1]) > 10) clearTimeout(timer.current);
    },
    onPointerUp: (e) => e.pointerType === "touch" && stop(),
    onPointerCancel: stop,
    onContextMenu: (e) => start.current && e.preventDefault(), // Android opens a menu on a long press
    onClick: (e) => {
      const id = idAt(e);
      if (held.current) held.current = false;
      else if (id) {
        stop();
        onOpen(id);
      }
    },
    onFocus: (e) => !calm && e.target.matches(":focus-visible") && setPlaying(idAt(e) || ""),
    onBlur: () => setPlaying(""),
    onKeyDown: (e) => {
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: "down", ArrowUp: "up" }[e.key];
      if (!step) return;
      const all = [...grid.current.querySelectorAll("button[data-id]")];
      const across = all.filter((b) => b.offsetParent && b.getBoundingClientRect().top === all[0].getBoundingClientRect().top).length || 1;
      const next = all[all.indexOf(document.activeElement) + (step === "down" ? across : step === "up" ? -across : step)];
      if (!next) return;
      e.preventDefault();
      next.focus();
    },
  };

  // The big one stays until it's back in its place
  const [shown, setShown] = useState("");
  if (peek && peek !== shown) setShown(peek);
  const big = shown && items.find((it) => it.id === shown);
  return (
    <div className="relative min-h-0 flex-1">
      <ul ref={grid} aria-label={label} {...hands} className="grid h-full grid-cols-2 content-start gap-x-3 gap-y-5 overflow-y-auto p-3 @sm/window:grid-cols-3 @lg/window:grid-cols-4 @lg/window:gap-x-5 @lg/window:gap-y-6 @lg/window:p-5 @xl/window:grid-cols-5">
        {items.map((it) => (
          <Picture key={it.id} item={it} color={colorOf(it)} fact={factOf(it)} link={links[it.id]} playing={playing === it.id} want={want} see={see} />
        ))}
        {empty}
      </ul>
      {big && (
        <Big key={big.id} item={big} link={links[big.id]} color={colorOf(big)} open={peek === big.id} onGone={() => setShown("")}
          tile={() => grid.current.querySelector(`[data-id="${CSS.escape(big.id)}"] > span`)} />
      )}
    </div>
  );
};

export default Pictures;
