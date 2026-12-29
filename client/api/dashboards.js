import { isAuthed } from "./_lib/auth.js";
import { MAX_ITEMS, addItems, editItem, getDashboards, getItems, removeItem } from "./_lib/dashboards.js";

// The dashboards, behind the same sign-in as the tracker.
// GET    /api/dashboards                    -> { dashboards: [{ ...template, count }] }
// GET    /api/dashboards?d=recipes          -> { dashboard, items }
// POST   /api/dashboards?d=recipes          {items: [{link, account, caption, title?, kind?, tags?}]} adds new posts
// PATCH  /api/dashboards?d=recipes&id=…     {title?, kind?, tags?, recipe?}  recipe: null goes back to the caption
// DELETE /api/dashboards?d=recipes&id=…     takes a post off the dashboard (Instagram isn't touched)
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (!isAuthed(req)) return res.status(401).json({ error: "Sign in first." });
  try {
    const dashboards = await getDashboards();
    const { d, id } = req.query;
    if (!d) {
      if (req.method !== "GET") return res.status(405).json({ error: "GET only" });
      const list = await Promise.all(
        Object.values(dashboards).map(async (t) => ({ ...t, count: Object.keys(await getItems(t.slug)).length }))
      );
      return res.status(200).json({ dashboards: list });
    }
    const dashboard = Object.hasOwn(dashboards, d) ? dashboards[d] : null;
    if (!dashboard) return res.status(404).json({ error: "There's no dashboard at this address." });

    if (req.method === "GET") {
      const items = Object.values(await getItems(d)).sort((a, b) => b.at - a.at);
      return res.status(200).json({ dashboard, items });
    }
    if (req.method === "POST") {
      const items = req.body?.items;
      if (!Array.isArray(items) || !items.length || items.length > MAX_ITEMS) {
        return res.status(400).json({ error: `Send 1 to ${MAX_ITEMS} posts at a time.` });
      }
      return res.status(200).json(await addItems(d, dashboard, items));
    }
    if (req.method === "PATCH") {
      const item = await editItem(d, dashboard, String(id || ""), req.body);
      return item ? res.status(200).json({ item }) : res.status(404).json({ error: "That post isn't on this dashboard." });
    }
    if (req.method === "DELETE") {
      await removeItem(d, String(id || ""));
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: "Method not allowed" });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ error: "The dashboard's database isn't answering. Try again in a minute." });
  }
}
