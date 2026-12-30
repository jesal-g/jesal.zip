import { useEffect, useSyncExternalStore } from "react";
import { call } from "../tracker/api";
import { TINT } from "../ui/colors";

// The lists from ListenBrainz (api/_lib/music.js), each kept once it's been read.
//   lists  {name: {items, more, at} or {error}}
let lists = {};
const listeners = new Set();
const set = (name, value) => {
  lists = { ...lists, [name]: value };
  listeners.forEach((fn) => fn());
};
const useLists = () =>
  useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, () => lists);

const asking = new Set();
async function read(name, query, add) {
  if (asking.has(name)) return;
  asking.add(name);
  const old = lists[name];
  try {
    const { items, more = false } = await call(`/api/resume?music=${query}`);
    set(name, { items: add ? [...old.items, ...items] : items, more, older: add, at: Date.now() });
  } catch (e) {
    if (old?.items) set(name, { ...old, at: Date.now() }); // keep what's there, and try again later
    else set(name, { error: e.message });
  }
  asking.delete(name);
}

// name: "now", "recent", or "artists/month". fresh: read it again every minute while you're looking
export function useList(name, { fresh = false, skip = false } = {}) {
  const found = useLists()[name];
  const [what, period] = name.split("/");
  const query = period ? `${what}&period=${period}` : what;
  useEffect(() => {
    if (skip) return;
    if (!lists[name]?.items) read(name, query);
    if (!fresh) return;
    const look = () => !document.hidden && !lists[name]?.older && Date.now() - (lists[name]?.at || 0) > 55000 && read(name, query);
    look();
    const timer = setInterval(look, 60000);
    return () => clearInterval(timer);
  }, [name, query, fresh, skip]);
  return { ...found, retry: () => read(name, query), next: () => read(name, `${query}&before=${found.items.at(-1).at / 1000}`, true) };
}

// The main artist of a song or album
export const byOf = (it) => it.lead || it.artist;

export const isBy = (it, artist) => same(byOf(it), artist) || Boolean(it.artists?.some((name) => same(name, artist)));

// A color for each artist, always the same one
const NAMES = Object.keys(TINT).filter((c) => c !== "gray");
export const colorOf = (it) => NAMES[[...(byOf(it) || it.name)].reduce((n, c) => (n * 31 + c.codePointAt(0)) % 9973, 7) % NAMES.length];
// The song itself when ListenBrainz knows its link, or a search for it
export const spotify = (it) => it.spotify || `https://open.spotify.com/search/${encodeURIComponent([it.name, byOf(it)].filter(Boolean).join(" "))}${it.kind === "song" ? "" : `/${it.kind}s`}`;
export const idOf = (it) => (it.at ? `${it.at}` : it.now ? "now" : [it.artist, it.name].filter(Boolean).join(" - "));
export const same = (a, b) => (a || "").toLowerCase() === (b || "").toLowerCase();

export const plays = (n) => `${n.toLocaleString("en-US")} play${n === 1 ? "" : "s"}`;
export const clock = (at) => new Date(at).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
export function dayOf(at) {
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(at).setHours(0, 0, 0, 0)) / 864e5);
  return days === 0 ? "Today" : days === 1 ? "Yesterday" : new Date(at).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}
