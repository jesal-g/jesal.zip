import { isAuthed } from "./_lib/auth.js";
import { forHome } from "./_lib/home.js";
import { MAX_ITEMS, addItems, editItem, getDashboards, getItems, removeItem } from "./_lib/dashboards.js";
import { AiError } from "./_lib/gemini.js";
import { addLink, needsAi, writeRecipe } from "./_lib/links.js";
import { nameItem } from "./_lib/naming.js";
import { postPage } from "./_lib/page.js";
import { forVisitors } from "../src/dashboards/visitor.js";

// The dashboards. Anyone can read a public one (src/dashboards/visitor.js says what they get). Everything else
// needs the same sign-in as the tracker. A private dashboard and one that doesn't exist answer visitors the same way.
// GET    /api/dashboards                    -> { dashboards: [{ ...template, count }] }
// GET    /api/dashboards?home=12            -> { recipe } one recipe to show on home, from the public ones. Another number, another recipe
//        …&mine=recipes:1767000000000          signed in: also from private ones, with { fresh: { slug: how many are newer } }
// GET    /api/dashboards?d=recipes          -> { dashboard, items, canEdit }
// GET    /api/dashboards?d=recipes&page=…   -> the web page of one post, for a link you share (vercel.json)
// POST   /api/dashboards?d=recipes          {items: [{link, account, caption, title?, kind?, tags?}]} adds new posts
// POST   /api/dashboards?d=recipes          {link} adds one post from a pasted link -> { item, already?, needsAi }
// POST   /api/dashboards?d=recipes          {write: id} has AI watch a YouTube video and write its recipe -> { item }
// POST   /api/dashboards?d=recipes          {name: id} has AI name a post and pick its category -> { item }
// PATCH  /api/dashboards?d=recipes&id=…     {title?, kind?, tags?, recipe?}  recipe: null goes back to the caption
// DELETE /api/dashboards?d=recipes&id=…     takes a post off the dashboard (Instagram isn't touched)
const isPublic = (dashboard) => dashboard?.access === "public";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const canEdit = isAuthed(req);
  const refuse = () => res.status(401).json({ error: "Sign in first." });
  if (req.method !== "GET" && !canEdit) return refuse();
  try {
    const dashboards = await getDashboards();
    const { d, id, page, home, mine } = req.query;
    if (home && !d) {
      if (req.method !== "GET" || !/^\d{1,9}$/.test(home)) return res.status(400).json({ error: "Ask for a number, like 12." });
      const yours = canEdit && mine !== undefined;
      // Everyone who isn't signed in gets the same answer, so it's worked out once and kept for a while
      if (mine === undefined) res.setHeader("Cache-Control", "public, s-maxage=900, stale-while-revalidate=3600");
      return res.status(200).json(await forHome(yours ? dashboards : Object.fromEntries(Object.entries(dashboards).filter(([, t]) => isPublic(t))), Number(home), yours ? String(mine) : null));
    }
    if (!d) {
      if (req.method !== "GET") return res.status(405).json({ error: "GET only" });
      const list = await Promise.all(
        Object.values(dashboards)
          .filter((t) => canEdit || isPublic(t))
          .map(async (t) => ({ ...t, count: Object.keys(await getItems(t.slug)).length }))
      );
      return res.status(200).json({ dashboards: list });
    }
    const dashboard = Object.hasOwn(dashboards, d) ? dashboards[d] : null;

    if (req.method === "GET" && page) {
      const posts = isPublic(dashboard) ? await getItems(d) : {};
      const post = Object.hasOwn(posts, page) ? posts[page] : null;
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      return res.status(200).send(await postPage(dashboard, d, page, post));
    }
    if (!canEdit && !isPublic(dashboard)) return refuse();
    if (!dashboard) return res.status(404).json({ error: "There's no dashboard at this address." });

    if (req.method === "GET") {
      const items = Object.values(await getItems(d)).sort((a, b) => b.at - a.at);
      return res.status(200).json({ dashboard, items: canEdit ? items : items.map((it) => forVisitors(dashboard, it)), canEdit });
    }
    if (req.method === "POST" && typeof req.body?.link === "string") {
      const added = await addLink(d, dashboard, req.body.link);
      return res.status(200).json({ ...added, needsAi: needsAi(dashboard, added.item) });
    }
    if (req.method === "POST" && typeof req.body?.write === "string") {
      return res.status(200).json({ item: await writeRecipe(d, dashboard, req.body.write) });
    }
    if (req.method === "POST" && typeof req.body?.name === "string") {
      return res.status(200).json({ item: await nameItem(d, dashboard, req.body.name) });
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
    if (e instanceof AiError) return res.status(e.status).json({ error: e.message });
    console.error(e);
    return res.status(500).json({ error: "The dashboard's database isn't answering. Try again in a minute." });
  }
}
