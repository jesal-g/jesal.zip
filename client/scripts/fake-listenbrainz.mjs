// Stands in for ListenBrainz, and for Spotify's pictures, with made-up music. Used by dev-signed-in.mjs and test-api.mjs
const SONGS = [["Paper Lanterns", "The Made Ups", "Night Bus"], ["Slow Elevator", "Sample Text", "Lobby Music"], ["Night Bus", "The Made Ups feat. Placeholder", "Night Bus"], ["Green Screen", "Placeholder", "Green Screen"], ["Lorem", "Sample Text", "Ipsum"], ["Second Draft", "Untitled Band", "Drafts"]];
const ALBUMS = [...new Set(SONGS.map((s) => s[2]))];
const TOTAL = 120, EACH = 40;
export const asked = [];
export const trouble = { on: false, many: false };

const credit = (artist) => artist.split(" feat. ").map((name, i, all) => ({ artist_credit_name: name, join_phrase: i < all.length - 1 ? " feat. " : "" }));
const art = (album) => ({ caa_id: 1000 + ALBUMS.indexOf(album), caa_release_mbid: `made-up-${ALBUMS.indexOf(album)}` });
// Sample Text isn't on Spotify
const spotify = (kind, name) => `https://open.spotify.com/${kind}/${name.replace(/\W/g, "").padEnd(22, "0")}`;
const listen = ([name, artist, album], n, at) => ({
  ...(at ? { listened_at: at } : {}),
  track_metadata: { track_name: name, artist_name: artist, release_name: album, additional_info: { artist_names: artist.split(" feat. "), ...(artist === "Sample Text" ? {} : { spotify_id: spotify("track", name), spotify_album_id: spotify("album", album), spotify_artist_ids: artist.split(" feat. ").map((one) => spotify("artist", one)) }) }, ...(n % 7 === 3 ? {} : { mbid_mapping: { artists: credit(artist), ...art(album) } }) },
});

export function fakeListenbrainz(url) {
  const u = new URL(url);
  if (u.hostname === "open.spotify.com" && u.pathname === "/oembed") {
    const id = u.searchParams.get("url").split("/").at(-1);
    return id.startsWith("Drafts") || id.startsWith("Second") ? new Response("Not found", { status: 404 }) : Response.json({ thumbnail_url: `https://image-cdn-ak.spotifycdn.com/image/ab67616d00001e02${id}` });
  }
  if (u.hostname !== "api.listenbrainz.org") return null;
  const q = Object.fromEntries(u.searchParams), what = u.pathname.split("/").at(-1);
  asked.push({ path: u.pathname, ...q });
  if (trouble.on) return Response.json({ code: 500, error: "Not today" }, { status: 500 });
  const payload = (x) => Response.json({ payload: x });
  if (what === "playing-now") return payload({ playing_now: true, listens: [listen(SONGS[0], 0)] });
  if (what === "listens") {
    const newest = Math.floor(Date.now() / 60000) * 60 - 600, at = (n) => newest - n * 5400;
    const all = Array.from({ length: TOTAL }, (_, n) => listen(SONGS[n % 10 === 9 ? 0 : (n * 5 + 1) % SONGS.length], n + 1, at(n))).filter((l) => l.listened_at < Number(q.max_ts || Infinity) && l.listened_at > Number(q.min_ts || 0));
    if (q.count === "1000") return payload({ listens: trouble.many ? Array(1000).fill(all[0]) : all, oldest_listen_ts: at(TOTAL - 1) });
    return payload({ listens: all.slice(0, Math.min(Number(q.count), EACH)), oldest_listen_ts: at(TOTAL - 1) });
  }
  if (q.range === "this_week") return new Response(null, { status: 204 });
  if (what === "artists") return payload({ artists: [...new Set(SONGS.map((s) => credit(s[1])[0].artist_credit_name))].map((name, i) => ({ artist_name: name, listen_count: 412 - i * 87 })) });
  if (what === "releases") return payload({ releases: ALBUMS.map((album, i) => ({ release_name: album, artist_name: credit(SONGS.find((s) => s[2] === album)[1])[0].artist_credit_name, listen_count: 203 - i * 31, ...art(album) })) });
  if (what === "recordings") return payload({ recordings: SONGS.map(([name, artist, album], i) => ({ track_name: name, artist_name: artist, artists: credit(artist), release_name: album, listen_count: 96 - i * 13, ...art(album) })) });
  return Response.json({ code: 404, error: "Not found" }, { status: 404 });
}
