// What Jesal listens to, from ListenBrainz (https://listenbrainz.org): free, and it needs no key, only LISTENBRAINZ_USER, his public name there.
// Vercel keeps each answer for a while, so many visitors cost one call.
const PERIODS = { week: "this_week", month: "this_month", year: "this_year", all: "all_time" };
const TOPS = { artists: ["artists", "artist", "artist_name"], albums: ["releases", "album", "release_name"], songs: ["recordings", "song", "track_name"] };
const SHOWN = 100;

async function listenbrainz(path, params = {}) {
  const res = await fetch(`https://api.listenbrainz.org/1/${path}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(8000) });
  if (res.status === 204) return {}; // nothing counted for this time yet
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.payload) throw new Error(`ListenBrainz answered ${res.status}: ${data.error || "nothing readable"}`);
  return data.payload;
}
const user = () => encodeURIComponent(process.env.LISTENBRAINZ_USER);

const cover = ({ caa_id: id, caa_release_mbid: release } = {}) => (id && release ? `https://coverartarchive.org/release/${release}/${id}-500.jpg` : undefined);
// "Someone feat. Someone Else" is still by Someone
const lead = (artists, artist, names) => {
  const first = artists?.[0]?.artist_credit_name || names?.[0];
  return first && first !== artist ? first : undefined;
};

function song({ listened_at: at, track_metadata: t }) {
  const known = t.mbid_mapping || {}, sent = t.additional_info || {};
  const spotify = [sent.spotify_id, sent.origin_url, ...(known.url_rels || []).map((x) => x.url)].find((url) => /^https:\/\/open\.spotify\.com\/track\/\w+$/.test(url || ""));
  return { kind: "song", name: t.track_name, artist: t.artist_name, lead: lead(known.artists, t.artist_name, sent.artist_names), album: t.release_name || undefined, image: cover(known), spotify, ...(at ? { at: at * 1000 } : { now: true }) };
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

async function top(name, period, limit) {
  const [list, kind, called] = TOPS[name];
  const data = await listenbrainz(`stats/user/${user()}/${list}`, { range: PERIODS[period], count: limit });
  return { items: (data[list] || []).map((x) => ({ kind, name: x[called], plays: x.listen_count, ...(kind === "artist" ? {} : { artist: x.artist_name, lead: lead(x.artists, x.artist_name), image: cover(x) }) })) };
}

// ?music=now | recent&before=1767225600 | artists, albums or songs&period=week, month, year or all
export async function music(req, res) {
  const { music: what, period = "month", before } = req.query;
  if (!(what === "now" || what === "recent" || Object.hasOwn(TOPS, what)) || !Object.hasOwn(PERIODS, period) || !(before === undefined || /^\d{9,10}$/.test(before))) return res.status(400).json({ error: "No such list" });
  if (!process.env.LISTENBRAINZ_USER) return res.status(503).json({ error: "Music isn't set up yet" });
  try {
    const data = what === "now" ? await recent(1) : what === "recent" ? await recent(SHOWN, before) : await top(what, period, SHOWN);
    res.setHeader("Cache-Control", `public, max-age=0, s-maxage=${Object.hasOwn(TOPS, what) ? 3600 : 30}, stale-while-revalidate=600`);
    return res.status(200).json(data);
  } catch (e) {
    console.error(String(e.message));
    res.setHeader("Cache-Control", "no-store");
    return res.status(502).json({ error: "ListenBrainz isn't answering right now" });
  }
}
