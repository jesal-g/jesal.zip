import { useEffect, useRef, useState } from "react";
import Link from "../ui/Link";
import TitleBar from "./TitleBar";
import { fitBox, useDesktopSize, usualBox } from "./layout";
import { navigate } from "./router";
import { placeWindow, raiseWindow, useIsFront, useWindow } from "./windows";
import "./window.css";

// The one window everything on the site is in.
//   id      its name in apps.js
//   title   what the title bar says: a file name, or the path of the page it shows
//   tab     what the browser tab says while this window is in front
//   path    apps only: the trail along the bottom, [{label, href?}]
//   status  apps only: a short fact at the bottom right
// Its content fills it and does its own scrolling.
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
  const place = win.max ? { x: 0, y: 0, w: size.w, h: size.h } : fitBox(moving || win.box || usualBox(id, size), size);
  const full = size.phone || win.max;

  const startDrag = (e) => {
    if (full || e.button || e.target.closest("button, a")) return;
    drag.current = { x: e.clientX - place.x, y: e.clientY - place.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onDrag = (e) => {
    if (drag.current) setMoving(fitBox({ ...place, x: e.clientX - drag.current.x, y: e.clientY - drag.current.y }, size));
  };
  const endDrag = () => {
    drag.current = null;
    if (!moving) return;
    placeWindow(id, moving);
    setMoving(null);
  };

  return (
    <section
      ref={box}
      tabIndex={-1}
      aria-label={title}
      hidden={!win.open || win.min}
      onPointerDownCapture={use}
      className={`site-window flex flex-col overflow-hidden bg-white font-mono text-gray-900 shadow-lg outline-none ${
        flows ? "relative rounded-lg" : size.phone ? "fixed inset-0" : `absolute ${win.max ? "" : "rounded-lg"}`
      }`}
      style={size.phone ? { zIndex: win.z } : { zIndex: win.z, left: place.x, top: place.y, width: place.w, height: place.h }}
    >
      <TitleBar
        title={title}
        className={full ? "" : "cursor-move touch-none"}
        onPointerDown={startDrag}
        onPointerMove={onDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      />
      <div className="relative min-h-0 flex-1">{children}</div>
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
    </section>
  );
};

export default Window;
