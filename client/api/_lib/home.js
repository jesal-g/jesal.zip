// What home shows from the dashboards: one saved recipe, and how many posts are new. Small on purpose, so home
// never has to load every saved post.
import { createHash } from "node:crypto";
import { hasRecipe, recipeOf } from "../../src/dashboards/recipe.js";
import { isYouTube } from "../../src/dashboards/source.js";
import { forVisitors } from "../../src/dashboards/visitor.js";
import { getItems } from "./dashboards.js";
import { pictureLinks } from "./pictures.js";
import { r2Configured } from "./r2.js";

// "recipes:1767000000000,workouts:0" -> { recipes: 1767000000000, workouts: 0 }
const times = (text) => Object.fromEntries(text.split(",").map((one) => one.split(":")).filter(([slug, at]) => slug && Number(at)).map(([slug, at]) => [slug, Number(at)]));

// Every day another one, the same all day, and adding a post rarely changes it: the lowest number wins
const draw = (day, id) => createHash("sha256").update(`${day}/${id}`).digest("hex");

//   dashboards  the ones this person may see, { slug: template }
//   day         "2026-12-29", their day
//   seen        when they last opened each dashboard, or null for a visitor
export async function forHome(dashboards, day, seen) {
  const lists = await Promise.all(Object.values(dashboards).map(async (t) => [t, Object.values(await getItems(t.slug))]));
  const choices = lists.flatMap(([t, items]) => {
    const aside = new Set(t.kinds.filter((k) => k.aside).map((k) => k.id));
    // One with a picture if there is any
    const order = (it) => `${isYouTube(it) || (it.video?.pictures && r2Configured()) ? 0 : 1}${draw(day, it.id)}`;
    return t.recipe ? items.filter((it) => !aside.has(it.kind) && hasRecipe(recipeOf(it))).map((it) => [t, it, order(it)]) : [];
  });
  const [t, item] = choices.reduce((best, one) => (best && best[2] < one[2] ? best : one), null) || [];
  let recipe = null;
  if (item) {
    const { id, link, title, kind, cal, protein } = forVisitors(t, item);
    const still = isYouTube(item) || !item.video?.pictures || !r2Configured() ? undefined : pictureLinks(t.slug, [id], { clips: false })[id].still;
    recipe = { dashboard: t.slug, name: t.title.toLowerCase(), id, link, title, color: t.kinds.find((k) => k.id === kind)?.color || "gray", cal, protein, still };
  }
  if (seen === null) return { recipe };
  const since = times(seen);
  return { recipe, fresh: Object.fromEntries(lists.map(([d, items]) => [d.slug, since[d.slug] ? items.filter((it) => it.at > since[d.slug]).length : 0])) };
}
