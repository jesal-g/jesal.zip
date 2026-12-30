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

// Shuffled, but always the same way. So going through them one by one feels random and never repeats
const place = (id) => createHash("sha256").update(id).digest("hex");

//   dashboards  the ones this person may see, { slug: template }
//   turn        which recipe: 0, 1, 2… goes through all of them and starts over
//   seen        when they last opened each dashboard, or null for a visitor
export async function forHome(dashboards, turn, seen) {
  const lists = await Promise.all(Object.values(dashboards).map(async (t) => [t, Object.values(await getItems(t.slug))]));
  const choices = lists.flatMap(([t, items]) => {
    const aside = new Set(t.kinds.filter((k) => k.aside).map((k) => k.id));
    // The ones without a picture come last
    const order = (it) => `${isYouTube(it) || (it.video?.pictures && r2Configured()) ? 0 : 1}${place(it.id)}`;
    return t.recipe ? items.filter((it) => !aside.has(it.kind) && hasRecipe(recipeOf(it))).map((it) => [t, it, order(it)]) : [];
  });
  choices.sort((a, b) => (a[2] < b[2] ? -1 : 1));
  const [t, item] = choices[turn % choices.length] || [];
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
