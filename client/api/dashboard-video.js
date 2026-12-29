import { isAuthed } from "./_lib/auth.js";
import { getDashboards, getItems, markVideo, validSyncKey, videoKey } from "./_lib/dashboards.js";
import { nameItem } from "./_lib/naming.js";
import { makePictures, pictureLinks } from "./_lib/pictures.js";
import { putFile, r2Configured, signedUrl } from "./_lib/r2.js";

// Your own copies of the videos, in a private R2 bucket.
// GET  /api/dashboard-video?d=recipes&id=…                 -> { url } that plays for 6 hours (sign-in only)
// POST /api/dashboard-video?d=recipes&id=…  {from: "https://….cdninstagram.com/…"}
//      copies one video from Instagram's servers. Needs sign-in or the sync key.
// Browsing by picture:
// GET  /api/dashboard-video?d=recipes&pictures=id,id,…     -> { pictures: { id: { still, clip } } } for the ones that have them.
//      On a public dashboard visitors get the small still, never the clip or the video: those aren't yours to hand out
// POST /api/dashboard-video?d=recipes&id=…  {pictures: true}  makes them from your copy (sign-in only) -> { video }
const HOURS = 6;
const MAX_BYTES = 150 * 1024 * 1024;
const MOST = 60; // pictures asked for at once

// Only Instagram's own video servers: this must never fetch an address someone made up
function instagramFile(address) {
  try {
    const url = new URL(address);
    const ours = /(?:^|\.)(?:cdninstagram\.com|fbcdn\.net)$/.test(url.hostname);
    return url.protocol === "https:" && !url.port && !url.username && ours ? url.href : null;
  } catch {
    return null;
  }
}

const withPictures = async (d, id, bytes) => {
  await makePictures(d, id, bytes);
  await markVideo(d, id, { pictures: true });
};

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const signedIn = isAuthed(req);
  const browsing = req.method === "GET" && Boolean(req.query.pictures);
  if (!signedIn && !browsing && !(req.method === "POST" && validSyncKey(req))) return res.status(401).json({ error: "Sign in first." });
  if (!r2Configured()) return res.status(503).json({ error: "Video storage isn't set up yet." });
  try {
    const d = String(req.query.d || "");
    const id = String(req.query.id || "");
    const dashboards = await getDashboards();
    const dashboard = Object.hasOwn(dashboards, d) ? dashboards[d] : null;
    if (!signedIn && browsing && dashboard?.access !== "public") return res.status(401).json({ error: "Sign in first." });
    const items = dashboard ? await getItems(d) : {};
    if (browsing) {
      const ids = String(req.query.pictures).split(",").slice(0, MOST).filter((one) => Object.hasOwn(items, one) && items[one].video?.pictures);
      return res.status(200).json({ pictures: pictureLinks(d, ids, { clips: signedIn }) });
    }
    const item = Object.hasOwn(items, id) ? items[id] : null;
    if (!item) return res.status(404).json({ error: "That post isn't on this dashboard." });

    if (req.method === "GET") {
      if (!item.video) return res.status(404).json({ error: "There's no saved copy of this video." });
      return res.status(200).json({ url: signedUrl("GET", videoKey(d, id), HOURS * 3600) });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "GET or POST only" });
    if (req.body?.pictures === true) {
      if (!signedIn) return res.status(401).json({ error: "Sign in first." });
      if (!item.video) return res.status(404).json({ error: "There's no saved copy of this video." });
      if (!item.video.pictures) await withPictures(d, id);
      return res.status(200).json({ video: { ...item.video, pictures: true } });
    }
    if (item.video) return res.status(200).json({ saved: true, already: true, bytes: item.video.bytes });

    const from = instagramFile(req.body?.from);
    if (!from) return res.status(400).json({ error: "Send the video's address on Instagram's servers." });
    const file = await fetch(from, { redirect: "error" });
    const type = String(file.headers.get("content-type") || "");
    if (!file.ok || !type.startsWith("video/")) return res.status(502).json({ error: "Instagram didn't return a video. The link may have expired." });
    if (Number(file.headers.get("content-length")) > MAX_BYTES) return res.status(413).json({ error: "That video is over 150 MB." });
    const bytes = Buffer.from(await file.arrayBuffer());
    if (!bytes.length || bytes.length > MAX_BYTES) return res.status(502).json({ error: "The video came back empty or too big." });
    await putFile(videoKey(d, id), bytes, "video/mp4");
    await markVideo(d, id, { bytes: bytes.length });
    // Without them the post still works, and browsing by picture tries again
    await withPictures(d, id, bytes).catch((e) => console.error(`No pictures for ${id}:`, e.message));
    // The same goes for a proper name and category. Your next visit tries again
    if (item.guessed) await nameItem(d, dashboard, id, { video: bytes, ms: 25_000 }).catch((e) => console.error(`No name for ${id}:`, e.message));
    return res.status(200).json({ saved: true, bytes: bytes.length });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Couldn't save or open that video right now." });
  }
}
