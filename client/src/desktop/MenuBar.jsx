import { useEffect, useRef, useState } from "react";
import zip from "../assets/winrar_crop.png";
import { Magnifier } from "../search/Search";
import { KEYS, openSearch } from "../search/store";
import { appFor, NAMES, PRIVATE } from "./apps";
import { useDesktopSize } from "./layout";
import { choose, useMenu } from "./menu";
import { useUrl } from "./router";
import { askToSignIn, signOut, useSession } from "./session";

function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    // Right on the minute, each minute
    const id = setTimeout(() => setNow(new Date()), 60000 - (now.getTime() % 60000) + 20);
    return () => clearTimeout(id);
  }, [now]);
  return now;
}
const part = (now, how) => now.toLocaleString("en-US", how);

const LOOK = "rounded hover:underline active:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";

// The bar at the top that never goes away: home, the app you're in, what it can do, signing in and out, the time
const MenuBar = () => {
  const { phone, w } = useDesktopSize();
  const app = appFor(new URL(useUrl(), window.location.href).pathname);
  const { signedIn, lapsed, stuck } = useSession();
  const menu = useMenu(app);
  const items = PRIVATE.includes(app) && !signedIn && !lapsed ? [] : menu;
  const now = useNow();
  const day = `${part(now, { weekday: "short" })} ${part(now, { month: "short" })} ${now.getDate()}`;
  const time = part(now, { hour: "numeric", minute: "2-digit" });
  const session = signedIn ? { label: stuck ? "Sign out didn't work, try again" : "Sign out", run: signOut } : { label: "Sign in", run: askToSignIn };

  if (phone) return <PhoneBar name={NAMES[app] || "jesal.zip"} items={items} session={session} when={`${day}, ${time}`} />;
  return (
    <header className="absolute inset-x-0 top-0 z-10 flex h-7 items-center justify-between gap-[22px] whitespace-nowrap border-b border-gray-900/10 bg-white/90 px-3.5 font-mono text-small text-gray-900">
      <nav aria-label="Menu" className="flex min-w-0 items-center gap-[22px]">
        <a href="/" className={`flex items-center gap-[7px] font-bold ${LOOK}`}>
          <img src={zip} alt="" className="h-[15px] w-5 [image-rendering:pixelated]" />
          jesal.zip
        </a>
        {NAMES[app] && <b>{NAMES[app]}</b>}
        {items.map((item) => (
          <button key={item.name} type="button" onClick={() => choose(item)} className={LOOK}>{item.label}</button>
        ))}
      </nav>
      <div className="flex shrink-0 items-center gap-[22px]">
        <button type="button" onClick={openSearch} title={`Search (${KEYS})`} className={`flex items-center gap-[7px] ${LOOK}`}><Magnifier className="h-3.5 w-3.5" />Search</button>
        <button type="button" onClick={session.run} className={LOOK}>{session.label}</button>
        <time className="tabular-nums">{w >= 820 && `${day} `}{time}</time>
      </div>
    </header>
  );
};

const PhoneBar = ({ name, items, session, when }) => {
  const [open, setOpen] = useState(false);
  const bar = useRef(null);
  const button = useRef(null);
  useEffect(() => {
    if (!open) return;
    const away = (e) => !bar.current.contains(e.target) && setOpen(false);
    const escape = (e) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      button.current.focus();
    };
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  const pick = (run) => () => {
    setOpen(false);
    run();
  };
  const row = "block w-full px-4 py-3 text-left hover:bg-gray-100 active:bg-gray-200 focus:outline-none focus-visible:bg-gray-100";

  return (
    <header ref={bar} className="absolute inset-x-0 top-0 z-10 flex h-11 items-center justify-between border-b border-gray-200 bg-white pl-3 pr-1.5 font-mono text-[0.9375rem] text-gray-900">
      <a href="/" aria-label="Home" className="flex h-11 w-14 items-center rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
        <img src={zip} alt="" className="h-[21px] w-7 [image-rendering:pixelated]" />
      </a>
      <b className="truncate">{name}</b>
      <button ref={button} type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="h-11 w-14 rounded active:bg-gray-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">Menu</button>
      {open && (
        <nav aria-label="Menu" className="absolute right-0 top-11 w-60 overflow-hidden rounded-bl-lg border-b border-l border-gray-200 bg-white shadow-lg">
          <button type="button" onClick={pick(openSearch)} className={row}>Search</button>
          {items.map((item) => <button key={item.name} type="button" onClick={pick(() => choose(item))} className={row}>{item.label}</button>)}
          <button type="button" onClick={pick(session.run)} className={row}>{session.label}</button>
          <p className="border-t border-gray-200 px-4 py-2 text-small text-gray-600">{when}</p>
        </nav>
      )}
    </header>
  );
};

export default MenuBar;
