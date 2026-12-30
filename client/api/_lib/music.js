// What Jesal listens to, from ListenBrainz (https://listenbrainz.org): free, and it needs no key, only LISTENBRAINZ_USER, his public name there.
// Vercel keeps each answer for a while, so many visitors cost one call.
const PERIODS = { week: "this_week", month: "this_month", year: "this_year", all: "all_time" };
const TOPS = { artists: ["artists", "artist", "artist_name"], albums: ["releases", "album", "release_name"], songs: ["recordings", "song", "track_name"] };
const SHOWN = 100;
const MOST = 1000; // songs ListenBrainz sends at once

async function listenbrainz(path, params = {}) {
  const res = await fetch(`https://api.listenbrainz.org/1/${path}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(8000) });
  if (res.status === 204) return {}; // nothing counted for this time yet
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.payload) throw new Error(`ListenBrainz answered ${res.status}: ${data.error || "nothing readable"}`);
  return data.payload;
}
const user = () => encodeURIComponent(process.env.LISTENBRAINZ_USER);

const LINK = /^https:\/\/open\.spotify\.com\/((track|album|artist)\/[A-Za-z0-9]{22})$/;
const link = (...urls) => urls.find((url) => LINK.test(url || ""));
const archived = ({ caa_id: id, caa_release_mbid: release } = {}) => (id && release ? `https://coverartarchive.org/release/${release}/${id}-500.jpg` : undefined);
// Spotify's own picture first (from ?music=cover, below), then the Cover Art Archive's, which is slower and has fewer
const pictures = (url, archive) => {
  const [image, other] = [url && `/api/resume?music=cover&of=${url.match(LINK)[1]}`, archive].filter(Boolean);
  return { image, other };
};
// "Someone feat. Someone Else" is still by Someone
const lead = (artists, artist, names) => {
  const first = artists?.[0]?.artist_credit_name || names?.[0];
  return first && first !== artist ? first : undefined;
};

function song({ listened_at: at, track_metadata: t }) {
  const known = t.mbid_mapping || {}, sent = t.additional_info || {};
  const spotify = link(sent.spotify_id, sent.origin_url, ...(known.url_rels || []).map((x) => x.url));
  const names = sent.artist_names?.length ? sent.artist_names : known.artists?.map((x) => x.artist_credit_name);
  return {
    kind: "song", name: t.track_name, artist: t.artist_name, lead: lead(known.artists, t.artist_name, sent.artist_names), artists: names?.length > 1 ? names : undefined,
    album: t.release_name || undefined, spotify, ...pictures(spotify, archived(known)), ...(at ? { at: at * 1000 } : { now: true }),
  };
}

// before: only songs from before this time, in seconds
async function recent(limit, before) {
  const [now, past] = await Promise.all([
    before ? {} : listenbrainz(`user/${user()}/playing-now`),
    listenbrainz(`user/${user()}/listens`, { count: limit, ...(before ? { max_ts: before } : {}) }),
  ]);
  const listens = past.listens || [];
  const items = listens.filter((l, i) => l.listened_at !== listens[i - 1]?.listened_at).map(song);
  return { items: [...(now.listens || []).slice(0, 1).map((l) => song({ ...l, listened_at: undefined })), ...items], more: listens.length > 0 && listens.at(-1).listened_at > past.oldest_listen_ts };
}

// When a period started, in seconds. Weeks start on Monday, and days change at midnight UTC, like ListenBrainz's
function start(period) {
  const now = new Date(), [y, m, d] = [now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()];
  return { week: Date.UTC(y, m, d - ((now.getUTCDay() + 6) % 7)), month: Date.UTC(y, m), year: Date.UTC(y, 0) }[period] / 1000;
}

// What's played most in these songs, the latest first when it's even
function count(name, listens) {
  const found = new Map();
  const add = (key, thing) => {
    const id = key.toLowerCase(), old = found.get(id);
    found.set(id, old ? { ...thing, ...old, plays: old.plays + 1 } : { ...thing, plays: 1 });
  };
  const clean = (thing) => Object.fromEntries(Object.entries(thing).filter(([, value]) => value !== undefined)); // so a later one can fill in what's missing
  for (const l of listens) {
    const s = song(l), sent = l.track_metadata.additional_info || {};
    const by = { artist: s.artist, lead: s.lead, artists: s.artists };
    if (name === "songs") add(`${s.name}\n${s.lead || s.artist}`, clean({ kind: "song", name: s.name, ...by, album: s.album, spotify: s.spotify, image: s.image, other: s.other }));
    else if (name === "artists") {
      (s.artists || [s.lead || s.artist]).forEach((artist, i) => {
        const spotify = link(sent.spotify_artist_ids?.[i]);
        add(artist, clean({ kind: "artist", name: artist, spotify, ...pictures(spotify) }));
      });
    } else if (s.album) {
      const spotify = link(sent.spotify_album_id), artist = sent.release_artist_name || s.lead || s.artist;
      add(`${s.album}\n${sent.release_artist_names?.[0] || s.lead || s.artist}`, clean({ kind: "album", name: s.album, artist, lead: lead(null, artist, sent.release_artist_names), spotify, ...pictures(spotify || s.spotify, s.other || (s.spotify ? undefined : s.image)) }));
    }
  }
  return [...found.values()].sort((a, b) => b.plays - a.plays);
}

// ListenBrainz works its lists out once a day at most, and not at all for a new account. Until there are too many songs to
// read at once, count them here instead, so a list is never behind
async function top(name, period, limit) {
  const { listens = [] } = await listenbrainz(`user/${user()}/listens`, { count: MOST, ...(period === "all" ? {} : { min_ts: start(period) - 1 }) });
  if (listens.length < MOST) return { items: count(name, listens.sort((a, b) => b.listened_at - a.listened_at)).slice(0, limit) };
  const [list, kind, called] = TOPS[name];
  const data = await listenbrainz(`stats/user/${user()}/${list}`, { range: PERIODS[period], count: limit });
  return { items: (data[list] || []).map((x) => ({ kind, name: x[called], plays: x.listen_count, ...(kind === "artist" ? {} : { artist: x.artist_name, lead: lead(x.artists, x.artist_name), ...pictures(null, archived(x)) }) })) };
}

// Sends the browser to Spotify's picture of a song, album or artist. Spotify tells anyone where it is, without a key
async function cover(req, res) {
  const { of, big } = req.query;
  if (!LINK.test(`https://open.spotify.com/${of}`)) return res.status(400).json({ error: "No such picture" });
  try {
    const found = await fetch(`https://open.spotify.com/oembed?url=https://open.spotify.com/${of}`, { signal: AbortSignal.timeout(5000) });
    const { thumbnail_url: url } = found.ok ? await found.json() : {};
    if (!/^https:\/\/[\w.-]+\.(spotifycdn\.com|scdn\.co)\//.test(url || "")) throw new Error(`Spotify answered ${found.status} for ${of}`);
    res.setHeader("Cache-Control", "public, max-age=86400, s-maxage=604800");
    res.setHeader("Location", big ? url.replace("/ab67616d00001e02", "/ab67616d0000b273") : url); // 300 pixels wide, or 640
    return res.status(302).end();
  } catch (e) {
    console.error(String(e.message));
    res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300");
    return res.status(404).json({ error: "No picture" });
  }
}

// ?music=now | recent&before=1767225600 | artists, albums or songs&period=week, month, year or all | cover&of=track/<id>
export async function music(req, res) {
  const { music: what, period = "month", before } = req.query;
  if (what === "cover") return cover(req, res);
  if (!(what === "now" || what === "recent" || Object.hasOwn(TOPS, what)) || !Object.hasOwn(PERIODS, period) || !(before === undefined || /^\d{9,10}$/.test(before))) return res.status(400).json({ error: "No such list" });
  if (!process.env.LISTENBRAINZ_USER) return res.status(503).json({ error: "Music isn't set up yet" });
  try {
    const data = what === "now" ? await recent(1) : what === "recent" ? await recent(SHOWN, before) : await top(what, period, SHOWN);
    res.setHeader("Cache-Control", `public, max-age=0, s-maxage=${Object.hasOwn(TOPS, what) ? 300 : 30}, stale-while-revalidate=600`);
    return res.status(200).json(data);
  } catch (e) {
    console.error(String(e.message));
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ error: "ListenBrainz isn't answering right now" });
  }
}
