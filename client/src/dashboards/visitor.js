// What someone who isn't signed in gets of a post on a public dashboard: the recipe, credit and a link to whoever
// made it. Not the caption (on YouTube, the description) or the saved video, because those belong to the people who made them. The page
// reads numbers and tags out of the caption, so they're worked out here instead.
import { parseMacros } from "./parse.js";
import { recipeOf } from "./recipe.js";
import { autoTags } from "./templates.js";

export function forVisitors(dashboard, post) {
  const { id, link, account, title, kind, at } = post;
  const numbers = dashboard.recipe ? parseMacros(post.caption) : {};
  const aside = dashboard.kinds.find((k) => k.id === kind)?.aside;
  return {
    id, link, account, title, kind, at,
    ...numbers,
    ...(post.ai ? { ai: true } : {}),
    ...(post.video?.pictures ? { still: true } : {}), // a small picture to browse by, but not that there's a saved video
    tags: post.tags || autoTags(dashboard, post, numbers),
    ...(dashboard.recipe ? { recipe: aside && !post.recipe ? { ingredients: [], steps: [] } : recipeOf(post) } : {}),
  };
}
