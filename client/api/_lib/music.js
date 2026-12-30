// What Jesal listens to, from Last.fm. Needs LASTFM_USER and LASTFM_API_KEY (free, https://www.last.fm/api/account/create).
// The key stays on the server. Vercel keeps each answer for a while, so many visitors cost one call.
const PERIODS = { week: "7day", month: "1month", year: "12month", all: "overall" };
const TOPS = { artists: ["user.gettopartists", "topartists", "artist"], albums: ["user.gettopalbums", "topalbums", "album"], songs: ["user.gettoptracks", "toptracks", "track"] };
const SHOWN = 100;

export const musicConfigured = () => Boolean(process.env.LASTFM_USER && process.env.LASTFM_API_KEY);

async function lastfm(method, params) {
  const query = new URLSearchParams({ method, user: process.env.LASTFM_USER, api_key: process.env.LASTFM_API_KEY, format: "json", ...params });
  const res = await fetch(`https://ws.audioscrobbler.com/2.0/?${query}`, { signal: AbortSignal.timeout(8000) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.error) throw new Error(`Last.fm answered ${res.status}: ${data.message || "nothing readable"}`);
  return data;
}

const list = (x) => (Array.isArray(x) ? x : x ? [x] : []); // one thing comes without a list around it
const web = (url) => (/^https:\/\//.test(url || "") ? url : undefined);
// Last.fm sends the same gray star for anything it has no picture of
const picture = (images) => {
  const url = web(list(images).at(-1)?.["#text"]);
  return url?.includes("2a96cbd8b46e442fc41c2b86b821562f") ? undefined : url;
};

async function recent(page, limit) {
  const { recenttracks } = await lastfm("user.getrecenttracks", { limit, page });
  const items = list(recenttracks?.track).map((t) => {
    const now = t["@attr"]?.nowplaying === "true";
    return { kind: "song", name: t.name, artist: t.artist?.["#text"], album: t.album?.["#text"] || undefined, image: picture(t.image), url: web(t.url), ...(now ? { now } : { at: Number(t.date?.uts) * 1000 }) };
  });
  return { items: page > 1 ? items.filter((it) => !it.now) : items, more: page < Number(recenttracks?.["@attr"]?.totalPages || 1) }; // what's on now comes with every page
}

async function top(name, period, limit) {
  const [method, outer, inner] = TOPS[name];
  const data = await lastfm(method, { period: PERIODS[period], limit });
  return { items: list(data[outer]?.[inner]).map((x) => ({ kind: inner === "track" ? "song" : inner, name: x.name, artist: x.artist?.name, plays: Number(x.playcount), image: inner === "album" ? picture(x.image) : undefined, url: web(x.url) })) };
}

// ?music=now | recent&page=2 | artists, albums or songs&period=week, month, year or all
export async function music(req, res) {
  const { music: what, period = "month" } = req.query;
  const page = Number(req.query.page || 1);
  if (!(what === "now" || what === "recent" || Object.hasOwn(TOPS, what)) || !Object.hasOwn(PERIODS, period) || !Number.isInteger(page) || page < 1 || page > 500) return res.status(400).json({ error: "No such list" });
  if (!musicConfigured()) return res.status(503).json({ error: "Music isn't set up yet" });
  try {
    const data = what === "now" ? await recent(1, 1) : what === "recent" ? await recent(page, SHOWN) : await top(what, period, SHOWN);
    res.setHeader("Cache-Control", `public, max-age=0, s-maxage=${Object.hasOwn(TOPS, what) ? 3600 : 30}, stale-while-revalidate=600`);
    return res.status(200).json(data);
  } catch (e) {
    console.error(String(e.message));
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ error: "Last.fm isn't answering right now" });
  }
}
