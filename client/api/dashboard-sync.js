import { isYouTube } from "../src/dashboards/source.js";
import { MAX_ITEMS, addItems, getDashboards, getItems, validSyncKey } from "./_lib/dashboards.js";

// How new Instagram saves arrive without anyone signing in: a scheduled job (Muse) calls this with
// the SYNC_KEY secret. It can list which posts are here and add new ones. It can't read
// captions, change posts or delete anything.
// GET  /api/dashboard-sync?d=recipes   -> { folder, known: [post ids], needCaption: [post ids], needVideo: [post ids] }
//      needCaption: added by link, and waiting for the rest. needVideo: never YouTube, those aren't downloaded
// POST /api/dashboard-sync?d=recipes   {items: [{link, account, caption}]} -> { added, skipped }
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!validSyncKey(req)) return res.status(401).json({ error: "Wrong or missing sync key." });
  try {
    const dashboards = await getDashboards();
    const d = req.query.d;
    const dashboard = Object.hasOwn(dashboards, d || "") ? dashboards[d] : null;
    if (!dashboard) return res.status(404).json({ error: "Unknown dashboard." });
    if (req.method === "GET") {
      const items = Object.values(await getItems(d));
      return res.status(200).json({
        folder: dashboard.folder,
        known: items.map((it) => it.id),
        needCaption: items.filter((it) => it.waiting).map((it) => it.id),
        needVideo: items.filter((it) => it.link && !it.video && !isYouTube(it)).map((it) => it.id),
      });
    }
    if (req.method !== "POST") return res.status(405).json({ error: "GET or POST only" });
    const items = req.body?.items;
    if (!Array.isArray(items) || !items.length || items.length > MAX_ITEMS) {
      return res.status(400).json({ error: `Send 1 to ${MAX_ITEMS} posts at a time.` });
    }
    // Titles and categories are worked out here, not taken from the caller
    const posts = items.map((p) => ({ link: p?.link, account: p?.account, caption: p?.caption }));
    return res.status(200).json(await addItems(d, dashboard, posts));
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "Couldn't save right now." });
  }
}
