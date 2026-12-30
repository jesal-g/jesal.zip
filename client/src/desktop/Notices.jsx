import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { dot } from "../ui/colors";
import { useDesktopSize } from "./layout";
import { EASE, moves } from "./motion";
import { dismiss, undoNotice, useNotices } from "./notify";

const hidden = () => document.hidden;
const onHidden = (fn) => {
  document.addEventListener("visibilitychange", fn);
  return () => document.removeEventListener("visibilitychange", fn);
};

// How long one stays, in seconds. The clock starts over once you stop pointing at it, or come back from another tab
const stays = ({ undo, tone }) => (undo ? 8 : tone === "bad" ? 8 : 4);

// A swipe to the right closes one, after this far or when it's quick
const FAR = 90; // px
const QUICK = 0.11; // px per ms

// Follows a finger to the right. To the left it only gives a little
function useSwipe(id) {
  const row = useRef(null);
  const start = useRef(null);
  const lift = (e) => {
    const from = start.current;
    if (from?.id !== e.pointerId) return;
    start.current = null;
    const dx = e.clientX - from.x;
    if (!from.going) return;
    if (e.type === "pointerup" && (dx > FAR || (dx > 10 && dx / (e.timeStamp - from.at) > QUICK))) return dismiss(id);
    const back = row.current.style.transform;
    row.current.style.transform = "";
    if (moves()) row.current.animate([{ transform: back }, { transform: "none" }], { duration: 200, easing: EASE });
  };
  return {
    ref: row,
    onPointerDown: (e) => {
      if (e.pointerType === "touch" && !start.current) start.current = { id: e.pointerId, x: e.clientX, y: e.clientY, at: e.timeStamp };
    },
    onPointerMove: (e) => {
      const from = start.current;
      if (from?.id !== e.pointerId) return;
      const dx = e.clientX - from.x;
      if (!from.going && Math.abs(dx) < 10) return;
      if (!from.going) e.currentTarget.setPointerCapture(e.pointerId);
      from.going = true;
      row.current.style.transform = `translateX(${dx > 0 ? dx : dx / 6}px)`;
    },
    onPointerUp: lift,
    onPointerCancel: lift,
  };
}

// gone: it's been closed and is on its way out
const Notice = ({ notice, gone }) => {
  const [held, setHeld] = useState(false);
  const away = useSyncExternalStore(onHidden, hidden);
  useEffect(() => {
    if (held || away || gone) return;
    const timer = setTimeout(() => dismiss(notice.id), stays(notice) * 1000);
    return () => clearTimeout(timer);
  }, [held, away, gone, notice]);
  const hold = { onPointerEnter: (e) => e.pointerType === "mouse" && setHeld(true), onPointerLeave: () => setHeld(false), onFocus: () => setHeld(true), onBlur: () => setHeld(false) };
  const swipe = useSwipe(notice.id);
  const button = "shrink-0 rounded px-2 py-1.5 hover:bg-gray-100 active:bg-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";

  return (
    <li {...hold} {...swipe} data-notice={notice.id} role={notice.tone === "bad" && !gone ? "alert" : undefined} aria-hidden={gone || undefined}
      className={`notice flex touch-pan-y ${gone ? "pointer-events-none absolute inset-x-0" : "pointer-events-auto"} items-center gap-2 rounded-lg border border-gray-900/10 bg-white py-2 pl-3.5 pr-2 font-mono text-sm text-gray-900 shadow-lg`}>
      <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: dot(notice.tone === "bad" ? "red" : "green") }} />
      <span className="min-w-0 flex-1 px-1 py-1 font-sans leading-snug [overflow-wrap:anywhere]">{notice.text}</span>
      {notice.undo && <button type="button" onClick={() => undoNotice(notice.id)} className={`${button} font-bold underline`}>Undo</button>}
      <button type="button" onClick={() => dismiss(notice.id)} aria-label="Close this message" className={`${button} text-gray-600`}>×</button>
    </li>
  );
};

// Top right under the menu bar, like a Mac. On a phone it's over the menu bar, so it never covers what you're doing
const Notices = () => {
  const { phone, bar } = useDesktopSize();
  const notices = useNotices();
  const [last, setLast] = useState(notices);
  const [going, setGoing] = useState([]); // closed, and still sliding out
  if (last !== notices) {
    const about = new Set(notices.map((n) => n.about).filter(Boolean)); // a newer one takes the place of an old one
    const closed = moves() ? last.filter((n) => !notices.includes(n) && !about.has(n.about)) : [];
    setLast(notices);
    if (closed.length) setGoing([...going, ...closed]);
  }

  // New ones slide in from the right, closed ones slide out to the right, and the rest glide to their new places
  const list = useRef(null);
  const tops = useRef(new Map());
  useLayoutEffect(() => {
    const leaving = new Set(going.map((n) => n.id));
    const now = new Map();
    for (const row of list.current.children) {
      const id = Number(row.dataset.notice);
      const old = tops.current.get(id);
      if (leaving.has(id)) {
        if (row.dataset.going) continue;
        row.dataset.going = "yes";
        row.style.top = `${old}px`;
        const { transform } = getComputedStyle(row);
        const out = row.animate([{ transform, opacity: 1 }, { transform: "translateX(calc(100% + 1.5rem))", opacity: 0 }], { duration: 160, easing: EASE, fill: "forwards" });
        out.onfinish = () => setGoing((rows) => rows.filter((n) => n.id !== id));
        continue;
      }
      now.set(id, row.offsetTop);
      if (!moves()) continue;
      if (old === undefined) row.animate([{ transform: "translateX(calc(100% + 1.5rem))", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 220, easing: EASE });
      else if (old !== row.offsetTop) row.animate([{ transform: `translateY(${old - row.offsetTop}px)` }, { transform: "none" }], { duration: 220, easing: EASE, composite: "add" });
    }
    tops.current = now;
  }, [notices, going]);

  const rows = [...notices, ...going];
  return (
    <div role="status" aria-live="polite" className="pointer-events-none absolute right-2 z-30 w-[calc(100%-1rem)] sm:right-4 sm:w-[23rem]" style={{ top: phone ? 6 : bar + 6 }}>
      <ul ref={list} aria-label="Messages" className="relative grid gap-2">{rows.map((n) => <Notice key={n.id} notice={n} gone={going.includes(n)} />)}</ul>
    </div>
  );
};

export default Notices;
