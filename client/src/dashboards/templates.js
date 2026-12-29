// Every dashboard is one of these plus its saved posts. The page draws whatever the
// template says, so a new dashboard (restaurants, workouts, …) needs a template and no new code.
//
//   slug      address: jesal.zip/dashboards/<slug>
//   folder    the Instagram saved folder that fills it
//   item      what one saved post is called, singular and plural
//   access    "public": anyone can look (visitor.js says at what). Anything else is private. Only you can change things
//   recipe    true: read ingredients, steps and macros out of each caption
//   kinds     categories in the sidebar. `words` sort new saves that arrive without a category.
//             `aside: true` keeps a category out of "All" (saved in the folder, but not an item)
//   tags      groups of filters. Every post is tagged by these rules until you edit its tags; your own
//             tags sit beside them. In a group, `match: "any"` shows posts with any picked tag (chicken
//             or beef) and "all" wants every one (high protein and meal prep). A tag applies when one of
//             its `words` is in the post or its numbers fit `min` or `max`, unless a `not` word is there or the
//             post is in a category it should `skip`
//   color     dot and header color: green, yellow, peach, blue, pink, teal, violet, lime, red, gray

export const RECIPES = {
  slug: "recipes",
  title: "Recipes",
  folder: "Recipes",
  item: ["recipe", "recipes"],
  access: "public",
  recipe: true,
  kinds: [
    { id: "mains", label: "Mains", color: "peach", words: "chicken, beef, steak, salmon, shrimp, turkey, pork, kebab, rice bowl, meal prep, sheet pan, taco bowl, tofu" },
    { id: "pasta", label: "Pasta & noodles", color: "yellow", words: "pasta, noodle, noodles, ramen, spaghetti, lasagna, alfredo, carbonara, udon, rigatoni, mac and cheese, mac n cheese, orzo" },
    { id: "wraps", label: "Wraps & pizza", color: "red", words: "wrap, burger, sandwich, pizza, burrito, gyro, pita, quesadilla, slider, sliders, sub, grinder, crunchwrap, taco, tacos, arayes" },
    { id: "soups", label: "Soups & curries", color: "teal", words: "soup, curry, stew, dal, daal, pho, chili, masala, paneer, butter chicken, broth" },
    { id: "breakfast", label: "Breakfast & eggs", color: "blue", words: "breakfast, egg, eggs, omelette, omelet, pancake, pancakes, french toast, oats, oatmeal, shakshuka, waffle, dosa" },
    { id: "sides", label: "Veg & sides", color: "green", words: "salad, potato, potatoes, fries, broccoli, side dish, garlic bread, bread, beans, cucumber, vegetable, slaw, fritters" },
    { id: "snacks", label: "Snacks", color: "lime", words: "snack, snacks, chips, popcorn, bites, wings, protein bar, protein bars, poppers, crisps" },
    { id: "sauces", label: "Sauces & dips", color: "violet", words: "sauce, dip, dressing, vinaigrette, salsa, guacamole, tzatziki, ranch, marinade, hummus, labneh" },
    { id: "desserts", label: "Desserts", color: "pink", words: "dessert, cake, cheesecake, brownie, brownies, cookie, cookies, ice cream, creami, pudding, chocolate, tiramisu, pie, matcha, latte, shake, smoothie, sweet treat" },
    { id: "tips", label: "Tips & technique", color: "gray", aside: true, words: "food science, cooking tip, technique, how to temper, defrost" },
    { id: "other", label: "Not recipes", color: "gray", aside: true, words: "restaurant review, bourdain, giveaway" },
  ],
  tags: [
    {
      id: "style",
      label: "Style",
      match: "all",
      tags: [
        { id: "high-protein", label: "High protein", words: "high protein, high-protein, packed with protein, protein packed, protein-packed", min: { protein: 30 } },
        { id: "lighter", label: "Lighter", words: "low calorie, low-calorie, low cal, lower calorie, calorie deficit, high volume, lighter, healthier", max: { cal: 500 }, not: "calorie bomb" },
        { id: "cheat-meal", label: "Cheat meal", words: "cheat meal, calorie bomb, indulgent, decadent, fried chicken, cheesecake, cookies, triple garlic, queso", not: "low calorie, low cal, lower calorie, high protein, lighter, healthier, healthy, calories, macros" },
        { id: "meal-prep", label: "Meal prep", words: "meal prep, meal prepping, mealprep, freezer, batch cook" },
        { id: "quick", label: "Quick", words: "quick, 5-minute, 10-minute, 15-minute, 20-minute, 30-minute, 5 minute, 10 minute, 15 minute, 20 minute, 30 minute, in 5 minutes, in 10 minutes, in 15 minutes, in 20 minutes, in under 20 minutes, in under 30 minutes, under 30 minutes" },
      ],
    },
    {
      id: "protein",
      label: "Protein",
      match: "any",
      tags: [
        { id: "chicken", label: "Chicken", words: "chicken, hainan, chick-fil-a" },
        { id: "beef", label: "Beef", words: "beef, steak, brisket" },
        { id: "turkey", label: "Turkey", words: "turkey" },
        { id: "pork", label: "Pork", words: "pork, bacon, ham, sausage, prosciutto, pepperoni, pancetta, guanciale, salami, char siu, lap cheong, chorizo" },
        { id: "lamb", label: "Lamb", words: "lamb" },
        { id: "seafood", label: "Fish & seafood", words: "salmon, shrimp, prawn, prawns, tuna, cod, fish, tilapia, crab, lobster" },
        { id: "eggs", label: "Eggs", words: "eggs, egg whites, omelette, omelet, shakshuka", skip: ["desserts", "wraps", "mains"] },
        { id: "beans-tofu", label: "Beans & tofu", words: "tofu, lentil, lentils, chickpea, chickpeas, black beans, beans, dal, daal, edamame, chole, tempeh" },
      ],
    },
  ],
};

export const BUILT_IN = { [RECIPES.slug]: RECIPES };

export const COLORS = ["green", "yellow", "peach", "blue", "pink", "teal", "violet", "lime", "red", "gray"];
export const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

// Words that name an ingredient without the dish being about it
const NOT_THE_DISH = /\b(?:chicken|beef|fish|turkey) (?:broth|stock|bouillon|bullion|boullion|seasoning|sauce|powder|cube|bone broth)|(?:egg|eggs?) wash|turkey bacon/gi;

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
  const tagIds = new Set();
  const numbers = (o) => {
    const out = {};
    for (const key of ["protein", "cal"]) if (Number.isFinite(o?.[key])) out[key] = o[key];
    return Object.keys(out).length ? out : null;
  };
  const tags = (Array.isArray(t.tags) ? t.tags : []).slice(0, 8).map((g) => ({
    id: text(g?.id, 30),
    label: text(g?.label, 40),
    match: g?.match === "any" ? "any" : "all",
    tags: (Array.isArray(g?.tags) ? g.tags : [])
      .slice(0, 20)
      .map((x) => ({
        id: text(x?.id, 30),
        label: text(x?.label, 40),
        words: text(x?.words, 600),
        ...(text(x?.not, 300) ? { not: text(x.not, 300) } : {}),
        ...(Array.isArray(x?.skip) ? { skip: x.skip.filter((k) => seen.has(k)) } : {}),
        ...(numbers(x?.min) ? { min: numbers(x.min) } : {}),
        ...(numbers(x?.max) ? { max: numbers(x.max) } : {}),
      }))
      .filter((x) => SLUG.test(x.id) && x.label && !tagIds.has(x.id) && tagIds.add(x.id)),
  })).filter((g) => SLUG.test(g.id) && g.label && g.tags.length);
  const item = Array.isArray(t.item) ? t.item.map((w) => text(w, 30)) : [];
  return {
    slug,
    title,
    folder: text(t.folder, 60) || title,
    item: item[0] && item[1] ? [item[0], item[1]] : ["post", "posts"],
    access: t.access === "public" ? "public" : "private",
    recipe: Boolean(t.recipe),
    kinds,
    tags,
  };
}

const wordRe = (words) => {
  const list = String(words || "").split(",").map((w) => w.trim()).filter(Boolean);
  return list.length ? new RegExp(`(?<![\\p{L}])(?:${list.map(escape).join("|")})(?![\\p{L}])`, "iu") : null;
};
const compiled = new WeakMap(); // templates don't change while a page is open
function rulesOf(template) {
  if (!compiled.has(template)) {
    compiled.set(template, (template.tags || []).flatMap((g) => g.tags).map((x) => ({ ...x, yes: wordRe(x.words), no: wordRe(x.not) })));
  }
  return compiled.get(template);
}

// The tags a post gets from the template's rules. `numbers` is { protein, cal } when known.
export function autoTags(template, post, numbers = {}) {
  if (template.kinds.find((k) => k.id === post.kind)?.aside) return [];
  // Hashtags are left out: creators add ones that have nothing to do with the post
  const own = (post.recipe?.ingredients || []).flatMap((g) => g.items).join("\n");
  const body = `${post.title}\n${own}\n${post.caption}`.replace(/#[\p{L}\p{N}_]+/gu, " ").replace(NOT_THE_DISH, " ");
  return rulesOf(template)
    .filter((x) => {
      if (x.no?.test(body) || x.skip?.includes(post.kind)) return false;
      if (x.yes?.test(body)) return true;
      const over = x.min && Object.entries(x.min).some(([key, n]) => numbers[key] >= n);
      const under = x.max && Object.entries(x.max).some(([key, n]) => numbers[key] && numbers[key] <= n);
      return Boolean(over || under);
    })
    .map((x) => x.id);
}

export const MAX_TAG = 30;
// Tag list from a form or a file: trimmed, no repeats ("Date Night" and "date night" are one tag)
export function cleanTags(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : [])
    .map((x) => text(x, MAX_TAG).replace(/\s+/g, " "))
    .filter((x) => x && !seen.has(x.toLowerCase()) && seen.add(x.toLowerCase()))
    .slice(0, 30);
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
  return best || (template.kinds.find((k) => !k.aside) || template.kinds[0]).id; // it was saved on purpose, so not one that's kept out of the list
}
