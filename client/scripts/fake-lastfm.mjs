// Stands in for Last.fm, with made-up music. Used by dev-signed-in.mjs and test-api.mjs
const art = (n) => [{ "#text": "", size: "small" }, { "#text": n === null ? "https://lastfm.freetls.fastly.net/i/u/300x300/2a96cbd8b46e442fc41c2b86b821562f.png" : `https://lastfm.freetls.fastly.net/i/u/300x300/made-up-${n}.png`, size: "extralarge" }];
const SONGS = [["Paper Lanterns", "The Made Ups", "Night Bus"], ["Slow Elevator", "Sample Text", "Lobby Music"], ["Night Bus", "The Made Ups", "Night Bus"], ["Green Screen", "Placeholder", "Green Screen"], ["Lorem", "Sample Text", "Ipsum"], ["Second Draft", "Untitled Band", "Drafts"]];
export const asked = [];
export const trouble = { on: false };

export function fakeLastfm(url) {
  const u = new URL(url);
  if (u.hostname !== "ws.audioscrobbler.com") return null;
  const q = Object.fromEntries(u.searchParams);
  asked.push(q);
  if (trouble.on) return Response.json({ error: 11, message: "Service Offline" }, { status: 500 });
  const web = (x) => `https://www.last.fm/music/${encodeURIComponent(x)}`;
  if (q.method === "user.getrecenttracks") {
    const page = Number(q.page), limit = Number(q.limit);
    const now = Math.floor(Date.now() / 1000);
    const track = Array.from({ length: Math.min(limit, 40) }, (_, i) => {
      const n = (page - 1) * 40 + i, [name, artist, album] = SONGS[(n * 5 + 1) % SONGS.length];
      return { name, artist: { "#text": artist }, album: { "#text": album }, image: art(n % 7 === 3 ? null : SONGS.findIndex((s) => s[2] === album)), url: web(name), date: { uts: String(now - 600 - n * 5400) } };
    });
    track.unshift({ name: SONGS[0][0], artist: { "#text": SONGS[0][1] }, album: { "#text": SONGS[0][2] }, image: art(0), url: web(SONGS[0][0]), "@attr": { nowplaying: "true" } });
    return Response.json({ recenttracks: { track, "@attr": { page: q.page, totalPages: "3" } } });
  }
  const artists = [...new Set(SONGS.map((s) => s[1]))].map((name, i) => ({ name, playcount: String(412 - i * 87), url: web(name), image: art(null) }));
  const albums = [...new Map(SONGS.map((s) => [s[2], s])).values()].map((s, i) => ({ name: s[2], artist: { name: s[1] }, playcount: String(203 - i * 31), url: web(s[2]), image: art(i) }));
  const songs = SONGS.map((s, i) => ({ name: s[0], artist: { name: s[1] }, playcount: String(96 - i * 13), url: web(s[0]), image: art(null) }));
  return Response.json({ "user.gettopartists": { topartists: { artist: artists } }, "user.gettopalbums": { topalbums: { album: albums } }, "user.gettoptracks": { toptracks: { track: songs } } }[q.method]);
}
