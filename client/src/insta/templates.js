// Every Instagram dashboard is one of these plus its saved posts. The page draws whatever the
// template says, so a new dashboard (restaurants, workouts, …) needs a template and no new code.
//
//   slug      address: jesal.zip/insta-dashboards/<slug>
//   folder    the Instagram saved folder it mirrors
//   item      what one saved post is called, singular and plural
//   recipe    true: read ingredients, steps and macros out of each caption
//   kinds     categories in the sidebar. `words` sort new saves that arrive without a category.
//             `aside: true` keeps a category out of "All" (saved in the folder, but not an item)
//   color     dot and header color: green, yellow, peach, blue, pink, teal, violet, lime, red, gray

export const RECIPES = {
  slug: "recipes",
  title: "Recipes",
  folder: "Recipes",
  item: ["recipe", "recipes"],
  recipe: true,
  kinds: [
    { id: "mains", label: "Mains", color: "peach", words: "chicken, beef, steak, salmon, shrimp, turkey, pork, kebab, rice bowl, meal prep, sheet pan, taco bowl, tofu" },
    { id: "pasta", label: "Pasta & noodles", color: "yellow", words: "pasta, noodle, noodles, ramen, spaghetti, lasagna, alfredo, carbonara, udon, rigatoni, mac and cheese, mac n cheese, orzo" },
    { id: "wraps", label: "Wraps, burgers & pizza", color: "red", words: "wrap, burger, sandwich, pizza, burrito, gyro, pita, quesadilla, slider, sliders, sub, grinder, crunchwrap, taco, tacos, arayes" },
    { id: "soups", label: "Soups & curries", color: "teal", words: "soup, curry, stew, dal, daal, pho, chili, masala, paneer, butter chicken, broth" },
    { id: "breakfast", label: "Breakfast & eggs", color: "blue", words: "breakfast, egg, eggs, omelette, omelet, pancake, pancakes, french toast, oats, oatmeal, shakshuka, waffle, dosa" },
    { id: "sides", label: "Veg, sides & bread", color: "green", words: "salad, potato, potatoes, fries, broccoli, side dish, garlic bread, bread, beans, cucumber, vegetable, slaw, fritters" },
    { id: "snacks", label: "Snacks", color: "lime", words: "snack, snacks, chips, popcorn, bites, wings, protein bar, protein bars, poppers, crisps" },
    { id: "sauces", label: "Sauces & dips", color: "violet", words: "sauce, dip, dressing, vinaigrette, salsa, guacamole, tzatziki, ranch, marinade, hummus, labneh" },
    { id: "desserts", label: "Desserts & drinks", color: "pink", words: "dessert, cake, cheesecake, brownie, brownies, cookie, cookies, ice cream, creami, pudding, chocolate, tiramisu, pie, matcha, latte, shake, smoothie, sweet treat" },
    { id: "tips", label: "Tips & technique", color: "gray", aside: true, words: "food science, cooking tip, technique, how to temper, defrost" },
    { id: "other", label: "Not recipes", color: "gray", aside: true, words: "restaurant review, bourdain, giveaway" },
  ],
};

export const BUILT_IN = { [RECIPES.slug]: RECIPES };

export const COLORS = ["green", "yellow", "peach", "blue", "pink", "teal", "violet", "lime", "red", "gray"];
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

// Checks a template from outside (written by AI, or by hand) and returns a clean copy, or null.
export function cleanTemplate(t) {
  if (!t || typeof t !== "object") return null;
  const slug = text(t.slug, 40);
  const title = text(t.title, 60);
  if (!SLUG.test(slug) || !title || !Array.isArray(t.kinds)) return null;
  const seen = new Set();
  const kinds = t.kinds
    .slice(0, 20)
    .map((k, i) => ({
      id: text(k?.id, 30),
      label: text(k?.label, 40),
      color: COLORS.includes(k?.color) ? k.color : COLORS[i % COLORS.length],
      words: text(k?.words, 600),
      ...(k?.aside ? { aside: true } : {}),
    }))
    .filter((k) => SLUG.test(k.id) && k.label && !seen.has(k.id) && seen.add(k.id));
  if (!kinds.length) return null;
  const item = Array.isArray(t.item) ? t.item.map((w) => text(w, 30)) : [];
  return {
    slug,
    title,
    folder: text(t.folder, 60) || title,
    item: item[0] && item[1] ? [item[0], item[1]] : ["post", "posts"],
    recipe: Boolean(t.recipe),
    kinds,
  };
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The category for a new save: the one whose words show up most, counting the title double
export function guessKind(template, title, caption) {
  let best = null;
  let bestScore = 0;
  for (const kind of template.kinds) {
    const words = kind.words.split(",").map((w) => w.trim()).filter(Boolean);
    if (!words.length) continue;
    const re = new RegExp(`(?<![\\p{L}])(?:${words.map(escape).join("|")})(?![\\p{L}])`, "giu");
    const score = 3 * (String(title).match(re) || []).length + Math.min(3, (String(caption).slice(0, 400).match(re) || []).length);
    if (score > bestScore) [best, bestScore] = [kind.id, score];
  }
  return best || template.kinds[template.kinds.length - 1].id;
}
