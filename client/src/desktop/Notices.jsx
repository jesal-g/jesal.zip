import { useEffect, useState, useSyncExternalStore } from "react";
import { dot } from "../ui/colors";
import { MENU, useDesktopSize } from "./layout";
import { dismiss, undoNotice, useNotices } from "./notify";
import "./notices.css";

const hidden = () => document.hidden;
const onHidden = (fn) => {
  document.addEventListener("visibilitychange", fn);
  return () => document.removeEventListener("visibilitychange", fn);
};

// How long one stays, in seconds. The clock starts over once you stop pointing at it, or come back from another tab
const stays = ({ undo, tone }) => (undo ? 8 : tone === "bad" ? 8 : 4);

const Notice = ({ notice }) => {
  const [held, setHeld] = useState(false);
  const away = useSyncExternalStore(onHidden, hidden);
  useEffect(() => {
    if (held || away) return;
    const timer = setTimeout(() => dismiss(notice.id), stays(notice) * 1000);
    return () => clearTimeout(timer);
  }, [held, away, notice]);
  const hold = { onPointerEnter: (e) => e.pointerType === "mouse" && setHeld(true), onPointerLeave: () => setHeld(false), onFocus: () => setHeld(true), onBlur: () => setHeld(false) };
  const button = "shrink-0 rounded px-2 py-1.5 hover:bg-gray-100 active:bg-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";

  return (
    <li {...hold} role={notice.tone === "bad" ? "alert" : undefined}
      className="notice pointer-events-auto flex items-center gap-2 rounded-lg border border-gray-900/10 bg-white py-2 pl-3.5 pr-2 font-mono text-sm text-gray-900 shadow-lg">
      <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: dot(notice.tone === "bad" ? "red" : "green") }} />
      <span className="min-w-0 flex-1 px-1 py-1 font-sans leading-snug [overflow-wrap:anywhere]">{notice.text}</span>
      {notice.undo && <button type="button" onClick={() => undoNotice(notice.id)} className={`${button} font-bold underline`}>Undo</button>}
      <button type="button" onClick={() => dismiss(notice.id)} aria-label="Close this message" className={`${button} text-gray-600`}>×</button>
    </li>
  );
};

// Top right under the menu bar, like a Mac. On a phone it's over the menu bar, so it never covers what you're doing
const Notices = () => {
  const { phone } = useDesktopSize();
  const notices = useNotices();
  return (
    <div role="status" aria-live="polite" className="pointer-events-none absolute right-2 z-30 w-[calc(100%-1rem)] sm:right-4 sm:w-[23rem]" style={{ top: phone ? 6 : MENU + 6 }}>
      <ul aria-label="Messages" className="grid gap-2">{notices.map((n) => <Notice key={n.id} notice={n} />)}</ul>
    </div>
  );
};

export default Notices;
