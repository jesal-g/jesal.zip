import { createHash, timingSafeEqual } from "node:crypto";
import { MAX_ITEMS, addItems, getDashboards, getItems } from "./_lib/insta.js";

// How new Instagram saves arrive without anyone signing in: a scheduled job (Muse) calls this with
// the INSTA_SYNC_KEY secret. It can list which posts are here and add new ones. It can't read
// captions, change posts or delete anything.
// GET  /api/insta-sync?d=recipes   -> { folder, known: [post ids] }
// POST /api/insta-sync?d=recipes   {items: [{link, account, caption}]} -> { added, skipped }
const digest = (s) => createHash("sha256").update(s).digest();

export function validKey(req) {
  const key = process.env.INSTA_SYNC_KEY;
  if (!key || key.length < 24) return false;
  const given = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  return timingSafeEqual(digest(given), digest(key));
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!validKey(req)) return res.status(401).json({ error: "Wrong or missing sync key." });
  try {
    const dashboards = await getDashboards();
    const d = req.query.d;
    const dashboard = Object.hasOwn(dashboards, d || "") ? dashboards[d] : null;
    if (!dashboard) return res.status(404).json({ error: "Unknown dashboard." });
    if (req.method === "GET") {
      return res.status(200).json({ folder: dashboard.folder, known: Object.keys(await getItems(d)) });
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
