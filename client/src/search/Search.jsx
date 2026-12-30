import { useEffect, useMemo, useRef, useState } from "react";
import { useDesktopSize } from "../desktop/layout";
import { useLeaving } from "../desktop/notify";
import { useSession } from "../desktop/session";
import { Dot } from "../ui/Tag";
import { find } from "./match";
import { pages } from "./pages";
import { closeSearch, forgetLists, loadLists, useSearch } from "./store";

export const Magnifier = ({ className }) => (
  <svg viewBox="0 0 16 16" aria-hidden="true" className={className} fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="6.5" cy="6.5" r="4.5" /><path d="M10 10l4.5 4.5" /></svg>
);

// How much of the screen the keyboard leaves on a phone
function useSeen() {
  const view = window.visualViewport;
  const [height, setHeight] = useState(view?.height);
  useEffect(() => {
    const change = () => setHeight(view.height);
    view?.addEventListener("resize", change);
    return () => view?.removeEventListener("resize", change);
  }, [view]);
  return height || window.innerHeight;
}

const NAMES = { posts: "saved posts", practice: "problems and drills" };
const idOf = (key) => `found-${key.replace(/[^\w-]/g, "_")}`;

// One box that finds anything on the site, like Spotlight. The arrow keys go through what it found and Enter opens it.
const Box = () => {
  const { posts, practice, loading, failed } = useSearch();
  const { signedIn } = useSession();
  const { phone } = useDesktopSize();
  const leaving = useLeaving();
  const seen = useSeen();
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState(null); // the key of the one you moved to. The first one until you do
  const list = useRef(null);
  const before = useRef(document.activeElement);

  useEffect(() => {
    loadLists(signedIn);
  }, [signedIn]);

  const typed = query.trim();
  const groups = useMemo(() => {
    const all = pages(signedIn, posts?.dashboards || []);
    if (!typed) return [{ id: "pages", label: "Pages", entries: all, total: all.length }];
    return find([
      { id: "pages", label: "Pages", entries: all },
      ...(posts?.groups || []).map((g) => ({ ...g, entries: g.entries.filter((e) => !leaving.has(e.key)) })),
      ...(practice || []),
    ], typed);
  }, [typed, signedIn, posts, practice, leaving]);
  const found = groups.flatMap((g) => g.entries);
  const at = Math.max(0, found.findIndex((e) => e.key === picked));
  const current = found[at];

  useEffect(() => {
    if (current) list.current.querySelector(`#${CSS.escape(idOf(current.key))}`)?.scrollIntoView({ block: "nearest" });
  }, [current]);

  const missing = failed.filter((name) => !(name === "posts" ? posts : practice));
  const says = !typed ? ""
    : loading && (!posts || (signedIn && !practice)) ? "Loading…"
    : missing.length ? `Couldn't load ${missing.map((name) => NAMES[name]).join(" or ")}, so they're missing here. Close this and open it again to retry.`
    : found.length ? "" : `Nothing found for “${typed}”.`;

  const cancel = () => {
    closeSearch();
    before.current?.focus?.({ preventScroll: true });
  };
  const onKeyDown = (e) => {
    if (e.nativeEvent.isComposing) return;
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (step && found.length) setPicked(found[(at + step + found.length) % found.length].key);
    else if (e.key === "Enter") list.current.querySelector("[aria-selected=true]")?.click();
    else if (e.key === "Escape") cancel();
    else if (!step && !(e.key === "Tab" && !phone)) return;
    e.preventDefault();
    e.stopPropagation();
  };

  return (
    <div className="absolute inset-0 z-[25] flex items-start justify-center bg-gray-900/10 px-2 pt-1.5 sm:px-4 sm:pt-[14vh]" onPointerDown={(e) => e.target === e.currentTarget && cancel()}>
      <section role="dialog" aria-modal="true" aria-label="Search" onKeyDown={onKeyDown} style={{ maxHeight: phone ? seen - 12 : "min(34rem, 72vh)" }}
        className="site-window flex w-full max-w-[40rem] flex-col overflow-hidden rounded-xl bg-white font-mono text-gray-900 shadow-2xl">
        <div className="flex shrink-0 items-center gap-3 pl-4 pr-2 sm:pr-4">
          <Magnifier className="h-5 w-5 shrink-0" />
          <input autoFocus type="text" value={query} onChange={(e) => { setQuery(e.target.value); setPicked(null); }} placeholder={signedIn ? "Search everything" : "Search pages and recipes"}
            role="combobox" aria-label="Search everything" aria-expanded="true" aria-controls="found" aria-activedescendant={current && idOf(current.key)} aria-autocomplete="list"
            autoComplete="off" autoCorrect="off" autoCapitalize="off" spellCheck="false" enterKeyHint="go"
            className="min-w-0 flex-1 bg-transparent py-3.5 text-lg !outline-none !ring-0 placeholder:text-gray-600 sm:text-xl" />
          {phone && <button type="button" onClick={cancel} className="shrink-0 rounded px-2 py-2 text-[0.9375rem] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">Cancel</button>}
        </div>
        <div ref={list} id="found" role="listbox" aria-label="Found" className="min-h-0 overflow-y-auto overscroll-contain border-t border-gray-200 empty:hidden">
          {groups.map((g) => (
            <div key={g.id} role="group" aria-label={g.label}>
              <p aria-hidden="true" className="flex justify-between gap-3 border-b border-gray-200 bg-gray-100 px-4 py-[5px] text-small leading-[1.1875rem] text-gray-700">
                <span>{g.label}</span>
                {g.total > g.entries.length && <span className="tabular-nums">{g.entries.length} of {g.total}</span>}
              </p>
              {g.entries.map((entry) => <Found key={entry.key} entry={entry} on={entry === current} onPoint={() => entry !== current && setPicked(entry.key)} />)}
            </div>
          ))}
        </div>
        {says && <p role="status" className="shrink-0 border-t border-gray-200 px-4 py-3 font-sans text-gray-700">{says}</p>}
      </section>
    </div>
  );
};

const Found = ({ entry, on, onPoint }) => {
  const Tag = entry.href ? "a" : "button";
  const open = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return; // a new tab
    closeSearch();
    entry.run?.();
  };
  return (
    <Tag id={idOf(entry.key)} role="option" aria-selected={on} tabIndex={-1} href={entry.href} type={entry.href ? undefined : "button"} onClick={open} onPointerMove={onPoint}
      className={`flex w-full items-center gap-3 border-b border-gray-100 px-4 py-2.5 text-left focus:outline-none ${on ? "bg-blue-600 text-white active:bg-blue-700" : "active:bg-gray-200"}`}>
      <span className="grid w-5 shrink-0 place-items-center">
        {entry.icon ? <img src={entry.icon} alt="" className="h-5 w-5 object-contain [image-rendering:pixelated]" /> : <Dot color={entry.color} />}
      </span>
      <span className="min-w-0 flex-1 line-clamp-2 text-[0.9375rem] leading-snug [overflow-wrap:anywhere]">{entry.title}</span>
      <span className={`max-w-[45%] shrink-0 truncate text-small ${on ? "text-white" : "text-gray-600"}`}>{entry.detail}</span>
    </Tag>
  );
};

const Search = () => {
  const { open } = useSearch();
  const { visit } = useSession();
  useEffect(() => {
    if (visit) forgetLists(); // signed out
  }, [visit]);
  return open ? <Box /> : null;
};

export default Search;
