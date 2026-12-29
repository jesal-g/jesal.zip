import { useEffect, useRef, useState } from "react";
import Link from "../ui/Link";
import TitleBar from "./TitleBar";
import { MENU, PHONE_MENU, fitBox, resizeBox, smallest, useDesktopSize, usualBox } from "./layout";
import { navigate } from "./router";
import { placeWindow, raiseWindow, useIsFront, useWindow } from "./windows";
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

// The one window everything on the site is in.
//   id      its name in apps.js
//   title   what the title bar says: a file name, or the path of the page it shows
//   tab     what the browser tab says while this window is in front
//   path    apps only: the trail along the bottom, [{label, href?}]
//   status  apps only: a short fact at the bottom right
// Its content fills it and does its own scrolling. Lay it out with @sm/window: and @lg/window: rather than sm:
// and lg:, because a window can be narrow on a wide screen.
const Window = ({ id, title, tab, path, status, children }) => {
  const win = useWindow(id);
  const size = useDesktopSize();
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

  const flows = size.phone && !app; // the files on a phone's home screen: one after another, as tall as they need
  const place = win.max ? { x: 0, y: MENU, w: size.w, h: size.h - MENU } : fitBox(moving || win.box || usualBox(id, size), size);
  const full = size.phone || win.max;

  // Dragging the title bar moves the window; dragging an edge or corner resizes it
  const grab = (edge) => ({
    onPointerDown: (e) => {
      if (full || e.button || e.target.closest("button, a")) return;
      drag.current = { edge, x: e.clientX, y: e.clientY, from: place };
      e.currentTarget.setPointerCapture(e.pointerId);
    },
    onPointerMove: (e) => {
      if (!drag.current) return;
      const { edge, x, y, from } = drag.current;
      const [dx, dy] = [e.clientX - x, e.clientY - y];
      setMoving(edge ? resizeBox(from, edge, dx, dy, smallest(id), size) : fitBox({ ...from, x: from.x + dx, y: from.y + dy }, size));
    },
    onPointerUp: endDrag,
    onPointerCancel: endDrag,
  });
  function endDrag() {
    drag.current = null;
    if (!moving) return;
    placeWindow(id, moving);
    setMoving(null);
  }

  return (
    <section
      ref={box}
      tabIndex={-1}
      aria-label={title}
      hidden={!win.open || win.min}
      onPointerDownCapture={use}
      className={`site-window flex flex-col overflow-hidden bg-white font-mono text-gray-900 shadow-lg outline-none ${
        flows ? "relative rounded-lg" : size.phone ? "fixed inset-x-0 bottom-0" : `absolute ${win.max ? "" : "rounded-lg"}`
      }`}
      style={size.phone ? { zIndex: win.z, ...(flows ? {} : { top: PHONE_MENU }) } : { zIndex: win.z, left: place.x, top: place.y, width: place.w, height: place.h }}
    >
      <TitleBar
        title={title}
        className={full ? "" : "cursor-move touch-none"}
        {...grab("")}
      />
      <div className={`window-body relative min-h-0 flex-1 ${flows ? "window-body-flows" : ""}`}>{children}</div>
      {path && (
        <div className="hidden shrink-0 items-center gap-4 border-t border-gray-200 bg-gray-100 px-3 py-1 text-small text-gray-700 sm:flex">
          <nav aria-label="Path" className="flex min-w-0 flex-1 gap-1.5 overflow-hidden whitespace-nowrap">
            {path.map((p, i) => (
              <span key={i} className={`flex gap-1.5 ${i === path.length - 1 ? "min-w-0" : "shrink-0"}`}>
                {i > 0 && <span className="text-gray-600">›</span>}
                {p.href ? (
                  <Link href={p.href} target="_self">{p.label}</Link>
                ) : (
                  <span className="truncate">{p.label}</span>
                )}
              </span>
            ))}
          </nav>
          {status && <span className="shrink-0">{status}</span>}
        </div>
      )}
      {!full && EDGES.map(([edge, look]) => <div key={edge} className={`absolute z-20 touch-none ${look}`} {...grab(edge)} />)}
    </section>
  );
};

export default Window;
