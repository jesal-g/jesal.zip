import { useEffect, useState, useSyncExternalStore } from "react";
import { getHome } from "../dashboards/api";
import { useSession } from "../desktop/session";
import { useList } from "../music/music";
import * as api from "../tracker/api";
import { localDate } from "../tracker/srs";

// What's going on, for home and the numbers on the icons: reviews due, new saves, and a recipe.
//   problems  saved problems {id: record}. undefined: not known yet, null: couldn't be read
//   brk       your break, {start} or null
//   recipe    the one home shows. Another one each time the site loads. undefined and null mean the same as above
//   fresh     {dashboard: how many were saved since you last opened it}
const BLANK = { problems: undefined, brk: null, recipe: undefined, fresh: {} };
let state = BLANK;
const listeners = new Set();
const set = (change) => {
  state = { ...state, ...change };
  listeners.forEach((fn) => fn());
};
const useNews = () =>
  useSyncExternalStore((fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, () => state);

// The tracker and drills say what they know, so the number goes down as you review
let heard = 0;
export function tellProblems(problems, brk = state.brk) {
  heard = Date.now();
  set({ problems, brk });
}

// When you last opened each dashboard, kept in this browser
const SEEN = "jesal.zip/seen";
const readSeen = () => {
  try {
    return JSON.parse(localStorage.getItem(SEEN)) || {};
  } catch {
    return {};
  }
};
export function markSeen(slug, at = Date.now()) {
  try {
    localStorage.setItem(SEEN, JSON.stringify({ ...readSeen(), [slug]: at }));
  } catch {
    // Private browsing: nothing counts as new
  }
  if (state.fresh[slug]) set({ fresh: { ...state.fresh, [slug]: 0 } });
}

// Each visit moves on to the next recipe. It starts somewhere random, and stays the same until the page loads again,
// so you can look at something else and come back to it
const TURN = "jesal.zip/recipe";
const turn = (() => {
  let n = Math.floor(Math.random() * 1000);
  try {
    const last = localStorage.getItem(TURN);
    if (/^\d{1,8}$/.test(last)) n = Number(last) + 1;
    localStorage.setItem(TURN, n);
  } catch {
    // Private browsing: a random one every time
  }
  return n;
})();
const VISITOR_TURNS = 40; // so their answers can be kept for a while (api/dashboards.js)

const FRESH_FOR = 5 * 60 * 1000;
async function loadReviews() {
  heard = Date.now();
  try {
    const [{ problems }, { break: brk }] = await Promise.all([api.getProblems({ quiet: true }), api.getSettings({ quiet: true })]);
    set({ problems: problems || {}, brk });
  } catch {
    heard = 0;
    if (!state.problems) set({ problems: null });
  }
}
let asked = null; // for whom: signed in or not
let askedAt = 0;
async function loadHome(mine) {
  const seen = readSeen();
  try {
    const { recipe, fresh = {} } = await getHome(mine ? turn : turn % VISITOR_TURNS, mine ? seen : null);
    // A dashboard you've never opened in this browser starts counting now
    if (mine) for (const slug in fresh) if (!seen[slug]) markSeen(slug);
    set({ recipe, fresh });
  } catch {
    asked = null;
    if (!state.recipe) set({ recipe: null });
  }
}

// Asks for what's needed on the page you're on, once the sign-in is certain. app: from appFor()
export function useKeepUp(app) {
  const { signedIn, checked, lapsed, visit } = useSession();
  useEffect(() => {
    if (!visit) return;
    asked = null;
    heard = 0;
    set(BLANK); // signed out
  }, [visit]);
  useEffect(() => {
    if (!checked || lapsed) return;
    const reviewing = app === "tracker" || app === "drill"; // they tell us themselves
    if (signedIn && !reviewing && Date.now() - heard > FRESH_FOR) loadReviews();
    if ((signedIn || app === "home") && (asked !== signedIn || (signedIn && app === "home" && Date.now() - askedAt > FRESH_FOR))) {
      asked = signedIn;
      askedAt = Date.now();
      loadHome(signedIn);
    }
  }, [app, checked, signedIn, lapsed, visit]);
}

function useToday() {
  const [today, setToday] = useState(localDate);
  useEffect(() => {
    const id = setInterval(() => setToday(localDate()), 60000);
    return () => clearInterval(id);
  }, []);
  return today;
}

// Reviews waiting, most overdue first. undefined until it's known, null when it can't be
export function useReviews() {
  const { problems, brk } = useNews();
  const today = useToday();
  if (!problems) return problems;
  const all = Object.values(problems).filter((p) => !p.mastered && p.next).sort((a, b) => a.next.localeCompare(b.next) || a.id.localeCompare(b.id));
  const onBreak = Boolean(brk && brk.start <= today);
  return { today, onBreak, brk, due: onBreak ? [] : all.filter((p) => p.next <= today), next: all.find((p) => p.next > today) || null };
}
export const useRecipe = () => useNews().recipe;

// The numbers on the icons, {itemId: {count, says}}
export function useBadges() {
  const { fresh } = useNews();
  const { signedIn, lapsed } = useSession();
  const due = useReviews()?.due.length || 0;
  if (!signedIn && !lapsed) return {};
  const saves = Object.values(fresh).reduce((a, b) => a + b, 0);
  return {
    ...(due ? { tracker: { count: due, says: `${due} due` } } : {}),
    ...(saves ? { dashboards: { count: saves, says: `${saves} new` } } : {}),
  };
}

// Which cards are on home. While one is loading its place is kept, so the windows don't jump
export function useCards() {
  const { problems, recipe } = useNews();
  const { signedIn, lapsed } = useSession();
  const reviews = (signedIn || lapsed) && problems !== null;
  const music = useList("now", { skip: true });
  return { reviews, recipe: recipe !== null, playing: !music.error && music.items?.length !== 0 };
}
