import { getDashboard, getDashboards } from "../dashboards/api";
import { ingredientsToText, recipeOf } from "../dashboards/recipe";

// Every post you may see, as {dashboards, groups}: a group for each dashboard
export async function loadPosts() {
  const dashboards = await getDashboards();
  const all = await Promise.all(dashboards.map(({ slug }) => getDashboard(slug, { quiet: true })));
  const groups = all.map(({ dashboard: d, items }) => {
    const kinds = Object.fromEntries(d.kinds.map((k) => [k.id, k]));
    return {
      id: d.slug,
      label: d.title,
      entries: [...items].sort((a, b) => b.at - a.at).map((it) => ({
        key: `post/${d.slug}/${it.id}`, // the same name as in desktop/notify.js, so one you're removing is gone here too
        title: it.title,
        detail: kinds[it.kind]?.label || "",
        words: `@${it.account} ${kinds[it.kind]?.label || ""} ${d.recipe ? ingredientsToText(recipeOf(it).ingredients) : ""}`,
        color: kinds[it.kind]?.color || "gray",
        href: `/dashboards/${d.slug}#${encodeURIComponent(it.id)}`,
      })),
    };
  });
  return { dashboards, groups };
}
