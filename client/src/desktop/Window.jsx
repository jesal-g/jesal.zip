import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "../ui/Link";
import { useCards } from "../home/news";
import TitleBar from "./TitleBar";
import { itemOf } from "./items";
import { calm } from "./motion";
import { MENU, PHONE_DOCK, PHONE_MENU, fitBox, resizeBox, smallest, useDesktopSize, usualBox } from "./layout";
import { navigate } from "./router";
import { closeWindow, minimizeWindow, placeWindow, raiseWindow, toggleExpand, useIsFront, useWindow } from "./windows";
import "./window.css";

// The strips you drag to resize. Corners come last so they sit on top of the edges.
const EDGES = [
  ["n", "inset-x-0 top-0 h-1 cursor-ns-resize"],
  ["s", "inset-x-0 bottom-0 h-1.5 cursor-ns-resize"],
  ["w", "inset-y-0 left-0 w-1.5 cursor-ew-resize"],
  ["e", "inset-y-0 right-0 w-1.5 cursor-ew-resize"],
  ["nw", "left-0 top-0 h-2 w-2 cursor-nwse-resize"],
  ["ne", "right-0 top-0 h-2 w-2 cursor-nesw-resize"],
  ["sw", "bottom-0 left-0 h-4 w-4 cursor-nesw-resize"],
  ["se", "bottom-0 right-0 h-4 w-4 cursor-nwse-resize"],
];

const dockIcon = (id) => document.querySelector(`[data-dock="${itemOf(id).id}"]`);

// Shrinks a window into its icon in the dock, or grows it back out
function slide(box, id, away) {
  const icon = dockIcon(id)?.getBoundingClientRect();
  if (calm() || !icon || !box.animate) return Promise.resolve();
  const from = box.getBoundingClientRect();
  const x = icon.left + icon.width / 2 - (from.left + from.width / 2);
  const y = icon.top + icon.height / 2 - (from.top + from.height / 2);
  const frames = [{ transform: "none", opacity: 1 }, { transform: `translate(${x}px, ${y}px) scale(${icon.width / from.width})`, opacity: 0.2 }];
  return box.animate(away ? frames : frames.reverse(), { duration: 220, easing: away ? "ease-in" : "ease-out" }).finished.catch(() => {});
}

// The parts before the last are links back
const Path = ({ parts, className = "", linkClass = "" }) => (
  <nav aria-label="Path" className={`flex min-w-0 gap-1.5 overflow-hidden whitespace-nowrap ${className}`}>
    {parts.map((p, i) => (
      <span key={i} className={`flex items-center gap-1.5 ${i === parts.length - 1 ? "min-w-0" : "shrink-0"}`}>
        {i > 0 && <span aria-hidden="true">›</span>}
        {p.href ? <Link href={p.href} target="_self" className={linkClass}>{p.label}</Link> : <span className="truncate" aria-current="page">{p.label}</span>}
      </span>
    ))}
  </nav>
);

// The one window everything on the site is in.
//   id      its name in apps.js
//   title   what the title bar says: a file name, or the path of the page it shows
//   tab     what the browser tab says while this window is in front
//   path    apps only: where you are, [{label, href?, long?}]. It's along the bottom, and on a phone in the title bar,
//           without jesal.zip (the zip in the menu bar) and without a part marked long
//   status  apps only: a short fact at the bottom right
// Its content fills it and does its own scrolling. Lay it out with @sm/window: and @lg/window: rather than sm:
// and lg:, because a window can be narrow on a wide screen.
const Window = ({ id, title, tab, path, status, children }) => {
  const win = useWindow(id);
  const tracker = useWindow("tracker");
  const size = useDesktopSize();
  const cards = useCards();
  const front = useIsFront(id);
  const box = useRef(null);
  const drag = useRef(null);
  const [moving, setMoving] = useState(null); // where it is mid-drag

  useEffect(() => {
    if (front && tab) document.title = tab;
  }, [front, tab]);

  // Opening an app moves the keyboard and screen reader into it, unless something in it already took focus
  const app = Boolean(path);
  useEffect(() => {
    if (app && front && !box.current.contains(document.activeElement)) box.current.focus({ preventScroll: true });
  }, [app, front]);

  // Clicking a window brings it to the front. For an app that also makes it the page you're on.
  const use = () => (app && !front ? navigate(win.url) : raiseWindow(id));

  // The three buttons. Leaving an app always goes home, or from a drill to the tracker.
  const leave = () => {
    if (app) navigate(id === "drill" ? tracker.url || "/tracker" : "/"); // the section you came from
    if (!app || id !== "drill") dockIcon(id)?.focus({ preventScroll: true });
  };
  const close = () => {
    closeWindow(id);
    leave();
  };
  const minimize = async () => {
    await slide(box.current, id, true);
    if (!app) minimizeWindow(id);
    else navigate("/"); // going home puts apps away and keeps them running
    dockIcon(id)?.focus({ preventScroll: true });
  };
  const expand = size.phone && app ? undefined : () => toggleExpand(id); // on a phone an app fills the screen already

  // Coming back out of the dock
  const away = useRef(win.min);
  useLayoutEffect(() => {
    if (away.current && !win.min && win.open) slide(box.current, id, false);
    away.current = win.min;
  }, [id, win.min, win.open]);

  const flows = size.phone && !app && !win.max; // the files on a phone's home screen: one after another, as tall as they need
  const place = win.max ? { x: 0, y: MENU, w: size.w, h: size.h - MENU } : fitBox(moving || win.box || usualBox(id, size, cards), size);
  const full = size.phone || win.max;

  // Dragging the title bar moves the window; dragging an edge or corner resizes it. A click that slips a little isn't
  // a drag, and only the finger that started one can move it.
  const grab = (edge) => ({
    onPointerDown: (e) => {
      if (full || drag.current || e.button || e.target.closest("button, a")) return;
      drag.current = { edge, id: e.pointerId, x: e.clientX, y: e.clientY, from: place, slip: e.pointerType === "mouse" ? 4 : 10 };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e) => {
      if (drag.current?.id !== e.pointerId) return;
      const { edge, x, y, from, slip } = drag.current;
      const [dx, dy] = [e.clientX - x, e.clientY - y];
      if (Math.hypot(dx, dy) < slip) return;
      drag.current.slip = 0; // it's a drag from here on, also on the way back
      setMoving(edge ? resizeBox(from, edge, dx, dy, smallest(id), size) : fitBox({ ...from, x: from.x + dx, y: from.y + dy }, size));
    },
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
  });
  function endDrag(e) {
    if (drag.current?.id !== e.pointerId) return;
    drag.current = null;
    if (!moving) return;
    placeWindow(id, moving);
    setMoving(null);
  }

  return (
    <section
      ref={box}
      tabIndex={-1}
      data-window={id}
      aria-label={title}
      hidden={!win.open || win.min}
      onPointerDownCapture={use}
      className={`site-window flex flex-col overflow-hidden bg-white font-mono text-gray-900 outline-none ${front ? "site-window-front" : "shadow-lg"} ${
        flows ? "relative rounded-lg" : size.phone ? "fixed inset-x-0" : `absolute ${win.max ? "" : "rounded-lg"}`
      }`}
      style={size.phone ? { zIndex: win.z, ...(flows ? {} : { top: PHONE_MENU, bottom: PHONE_DOCK }) } : { zIndex: win.z, left: place.x, top: place.y, width: place.w, height: place.h }}
    >
      <TitleBar
        title={size.phone && path ? <Path parts={path.slice(1).filter((p) => !p.long)} className="justify-center" linkClass="py-2.5" /> : title}
        name={title}
        close={close}
        minimize={minimize}
        expand={expand}
        expanded={win.max}
        onDoubleClick={(e) => !e.target.closest("button, a") && expand?.()}
        className={full ? "" : "cursor-move touch-none"}
        {...grab("")}
      />
      <div className={`window-body relative min-h-0 flex-1 ${flows ? "window-body-flows" : ""}`}>{children}</div>
      {path && (
        <div className="hidden shrink-0 items-center gap-4 border-t border-gray-200 bg-gray-100 px-3 py-1 text-small text-gray-700 sm:flex">
          <Path parts={path} className="flex-1" />
          {status && <span className="shrink-0">{status}</span>}
        </div>
      )}
      {!full && EDGES.map(([edge, look]) => <div key={edge} className={`absolute z-20 touch-none ${look}`} {...grab(edge)} />)}
    </section>
  );
};

export default Window;
