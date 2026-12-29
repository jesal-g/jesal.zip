// Turns an Instagram caption into ingredients and steps. Used by the page (importing a file)
// and by /api/dashboard-sync (new saves), so both read captions the same way.

const FRACTIONS = "¼½¾⅐⅑⅒⅓⅔⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞";
const UNIT =
  "g|gr|grams?|kg|mg|oz|ounces?|lbs?|pounds?|ml|l|liters?|litres?|cups?|c|tbsps?|tbs|tablespoons?|tsps?|teaspoons?|cloves?|cans?|sticks?|slices?|scoops?|pinch(?:es)?|dash(?:es)?|handfuls?|bunch(?:es)?|packets?|packs?|pieces?|inch|quarts?|pints?|spoons?|servings?";

const BULLET = /^[\s]*(?:[-–—•●▪▫◦‣∙·*✅✔☑✰★☆➡→👉🔸🔹◾◽■□]+️?\s*|\d{1,2}\s*[.)]\s+|\d️?⃣\s*)/u;
const STEP_NUMBER = /^\s*(?:(?:step\s*)?\d{1,2}\s*[.):-]\s*(?!\d)|\d️?⃣\s*|step\s*\d+\s*)/iu;
const HAS_QTY = new RegExp(`(?:^|[\\s(~:])(?:\\d+(?:[.,/⁄]\\d+)?|[${FRACTIONS}])\\s*[-–]?\\s*(?:\\d+(?:/\\d+)?|[${FRACTIONS}])?\\s*(?:${UNIT})\\b`, "iu");
const STARTS_QTY = new RegExp(`^\\(?~?(?:\\d|[${FRACTIONS}]|(?:an? |one |two |three |small |large |big |heaping )*(?:pinch|handful|splash|drizzle|few|little|dash|bunch|clove|can|jar)|equal parts|tsp|tbsp|juice of|zest of|salt|pepper|half)`, "iu");

const INGREDIENT_HEAD =
  /^(?:the\s+)?(?:full\s+)?(?:recipe\s+)?(?:ingredients?(?:\s+list)?|what (?:you.{0,4}ll|you|u) need|you(?:.{0,3}ll| will) need|shopping list|what went in|just grab)\b/i;
const STEP_HEAD =
  /^(?:the\s+)?(?:cooking\s+)?(?:instructions?|method|directions?|steps?|how to(?: make)?(?: it)?|preparation|prep|process|to make(?: it)?|to cook|to assemble|assembly|recipe steps|here.{0,3}s how(?: i make it| to make it)?)\b[^.!?]{0,40}$/i;
const NOTE_HEAD = /^(?:notes?|tips?|storage|macros?|nutrition|calories|announcements|pro tip|per serving|enjoy)\b/i;
const COOKING_VERB =
  /^(?:then\s+|next,?\s+|now,?\s+|once\s+|while\s+|after\s+|in an?\s+|on an?\s+|to an?\s+|using\s+|when\s+|start by\s+|first,?\s+|finally,?\s+|let\s+|make\s+|add\s+|mix\s+|stir\s+|cook\s+|bake\s+|heat\s+|preheat\s+|pre-heat\s+|combine\s+|whisk\s+|blend\s+|place\s+|put\s+|pour\s+|slice\s+|cut\s+|chop\s+|marinate\s+|serve\s+|season\s+|toss\s+|fry\s+|air ?fry\s+|boil\s+|simmer\s+|remove\s+|take\s+|cover\s+|spread\s+|top\s+|roll\s+|fold\s+|drizzle\s+|garnish\s+|wash\s+|rinse\s+|drain\s+|sear\s+|saute\s+|sauté\s+|roast\s+|grill\s+|flip\s+|transfer\s+|refrigerate\s+|freeze\s+|chill\s+|rest\s+|set\s+|bring\s+|reduce\s+|turn\s+|return\s+|dip\s+|coat\s+|dredge\s+|assemble\s+|layer\s+|knead\s+|form\s+|shape\s+|divide\s+|press\s+|melt\s+|soak\s+|grate\s+|mash\s+|peel\s+|sprinkle\s+|brush\s+|wrap\s+|stuff\s+|fill\s+|microwave\s+|warm\s+|toast\s+|prepare\s+|prep\s+|allow\s+|keep\s+|throw\s+|crack\s+|beat\s+|strain\s+|spray\s+|line\s+|store\s+|repeat\s+|finish\s+|switch\s+|oil\s+|use\s+|dice\s+|pat\s+|lay\s+|scoop\s+|adjust\s+|leave\s+|poke\s+|squeeze\s+|continue\s+|deglaze\s+|enjoy\b)/i;
const PROMO =
  /(link in (?:my )?bio|𝐁𝐢𝐨|cookbooks?\b|follow (?:me|for|@)|comment\s+["“”'‘’]|dm me|\bebook\b|discount code|recipes in (?:my )?bio|% off|save (?:this|for later)|tag me|let me know|substack|newsletter|patreon|subscribe|link(?:ed)? in (?:the )?(?:bio|description)|linked in|i.?ll (?:send|dm) (?:it|you)|drop (?:me )?a (?:comment|dm)|send me a (?:dm|message)|\bhmu\b|follow along|are you following|full recipe.{0,60}(?:https?:|website)|to find the full recipe)/i;

// "10g Carbs", "Protein: 49g", "Serves 4": facts about the dish, not part of it
const NUTRITION =
  /^[~\d.\s–-]*g?\s*(?:net\s+)?(?:carbs?|fats?|protein|fib(?:er|re)|sugar|calories|k?cals?)\b.{0,14}$|^(?:net\s+)?(?:carbs?|fats?|protein|fib(?:er|re)|calories|k?cals?|macros?)\s*[:\-–—(]|^(?:makes|serves|servings?|yields?|per (?:tub|meal|serving|tender|slice|bar))\b.{0,40}$|\d\s*g\s*(?:protein|p|carbs?|c)\b.*[|•/].*\d/i;
const PART_NAME =
  /(?:sauce|marinade|toppings?|filling|dressing|vinaigrette|rice|salad|seasoning|glaze|batter|crust|dough|frosting|icing|blend|mix|salsa|slaw|pita|garnish(?:es)?|layer|base|coating|skewers?|guacamole|tzatziki|wraps?|ingredients|chicken|beef|meat|salmon|fish|potatoes|dip|aioli|crema|ranch|gravy|noodles|pasta|topping|serving|assembly|sauce \d|breading|dredge)\s*(?:recipe)?$/i;
const NOT_PART = /^(?:soy|hot|fish|oyster|hoisin|bbq|worcestershire|buffalo|marinara|tomato|teriyaki|sriracha|cooked|ground|shredded|leftover|rotisserie|jasmine|basmati|white|brown|sushi|black|smoked|taco|cajun|italian|your|any|low|light)\b/i;
const FILLER = /^(?:(?:and |time to |serve and )?enjoy\b.{0,25}|bone apple teeth.*|full recipe.{0,12}|recipe.{0,12}|optional:?)$/i;

// The end of a YouTube description: who made the music, and thanks for watching
const CREDITS = /^(?:original (?:video|recipe)|music|musician|song|track|artist|audio|licen[cs]e|credits?)(?: (?:by|from|credits?|used))?\s*[:\-–|]|youtube audio library|welcome to (?:my|our) channel|thanks for watching/i;

// "**bold**" and styled unicode letters (𝐅𝐔𝐋𝐋) become plain text
const plain = (s) =>
  s
    .replace(/[\u{1d400}-\u{1d7ff}]/gu, (ch) => ch.normalize("NFKC"))
    .replace(/\*\*/g, "")
    .replace(/[\u200b\u200c\u2060\ufeff\u3164\u115f\u1160\uffa0]/g, "")
    .replace(/[\u00a0\u202f]/g, " ");

const FOREIGN = /[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af\u0600-\u06ff]/g;
const isForeign = (line) => (line.match(FOREIGN) || []).length > line.replace(/\s/g, "").length / 3;
// Some captions repeat the whole recipe in a second language: keep the English one
function oneLanguage(lines) {
  const english = lines.filter((line) => !isForeign(line));
  return english.length >= 5 ? english : lines;
}

export function captionLines(caption) {
  return String(caption || "")
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.replace(/ /g, " ").trim())
    .filter((line) => line && !/^[\s.\-–—•·⠀ㅤ_=]+$/.test(line))
    .filter((line) => !/^(?:#[\p{L}\p{N}_]+[\s,•.]*)+$/u.test(line));
}

const stripBullet = (line) => line.replace(BULLET, "").trim();
const stripEmoji = (s) => s.replace(/\p{Extended_Pictographic}|\p{Regional_Indicator}|\p{Emoji_Modifier}|\ufe0f|\u20e3|\u200d/gu, "").replace(/\s+/g, " ").trim();
const cleanHeading = (line) =>
  stripEmoji(plain(line))
    .replace(/^[[(<⇩✨~\-–•*\s]+|[\])>:⇩✨~\-–*\s]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
const withoutTags = (s) => s.replace(/(?:\s*#[\p{L}\p{N}_]+)+\s*$/u, "").trim();

function looksLikeStep(text) {
  if (STARTS_QTY.test(text) && !/[.!]\s+[A-Z]/.test(text) && text.length < 130) return false;
  if (COOKING_VERB.test(text)) return true;
  return text.length > 95 && /[.!]\s|\b(?:until|minutes?|mins?|then|heat|oven)\b/i.test(text);
}
function looksLikeIngredient(text, bulleted) {
  if (!text || text.length > 150 || PROMO.test(text)) return false;
  if (text.length > 100 && !(STARTS_QTY.test(text) && !/[.!]\s+[A-Z]/.test(text))) return false;
  if (/^[\w &]{3,18}:\s*\d/.test(text) && !/calor|protein|carb|fat|macro|serv|fib/i.test(text)) return true;
  if (/\b(?:calories|kcal|cals?|macros?|carbs|fats?:|per serving|servings|makes \d|this makes|serves)\b/i.test(text)) return false;
  if (/\d\s*g?\s*(?:of\s+)?protein\b(?!\s*(?:powder|shake|yogh?urt|milk|bar|pasta|bread|wrap|tortilla))|protein\s*[:\-–]\s*\d/i.test(text)) return false;
  if (looksLikeStep(text) && !STARTS_QTY.test(text)) return false;
  if (HAS_QTY.test(text)) return true;
  if (STARTS_QTY.test(text) && text.length < 70) return true;
  return bulleted && text.length < 60 && !/[.!?]$/.test(text);
}

// Where the search words are at the end of a YouTube description: four or more short lines in a row, with no punctuation
function findSearchWords(lines) {
  const found = new Set();
  let run = [];
  [...lines, ""].forEach((line, i) => {
    if (line && !/[.,:;!?()[\]\d]/.test(line) && line.split(/\s+/).length <= 8 && !looksLikeStep(line)) return run.push(i);
    if (run.length >= 4) run.forEach((at) => found.add(at));
    run = [];
  });
  return found;
}

// -> { ingredients: [{ group, items: [] }], steps: [] }
export function parseCaption(caption) {
  const lines = oneLanguage(captionLines(plain(String(caption || ""))));
  const ingredients = [];
  const steps = [];
  let mode = null; // null until something recipe-like shows up
  let group = null; // heading waiting for its first ingredient
  let counted = 0; // steps that had a number
  const searchWords = findSearchWords(lines);

  const addIngredient = (text) => {
    const last = ingredients[ingredients.length - 1];
    if (!last || group !== null) {
      ingredients.push({ group: group || "", items: [] });
      group = null;
    }
    ingredients[ingredients.length - 1].items.push(text);
  };

  lines.forEach((raw, i) => {
    const line = withoutTags(raw);
    if (!line) return;
    const bulleted = BULLET.test(line);
    const text = stripBullet(line);
    const heading = cleanHeading(line);
    const numbered = STEP_NUMBER.test(line);

    if (INGREDIENT_HEAD.test(heading) && heading.length < 70) {
      mode = "ingredients";
      const rest = line.split(/:\s*/).slice(1).join(": ").trim();
      if (rest && !/makes|serv|measured|portion|person/i.test(rest) && looksLikeIngredient(rest, true)) addIngredient(rest);
      else group = "";
      return;
    }
    if (STEP_HEAD.test(heading) && heading.length < 60 && (/:$/.test(line) || heading.split(" ").length <= 5) && !HAS_QTY.test(heading)) {
      mode = "steps";
      return;
    }
    if (NOTE_HEAD.test(heading) && heading.length < 60) {
      if (mode === "steps" || (mode === "ingredients" && /^(?:notes?|tips?|storage)/i.test(heading))) mode = "notes";
      return;
    }
    if (CREDITS.test(heading) || PROMO.test(line) || FILLER.test(stripEmoji(text))) return;
    if (NUTRITION.test(heading) && !/powder|shake|scoop/i.test(heading)) return;
    if (/\b(?:calories|k?cals?)\b/i.test(line) && /\b(?:protein|carbs|fat)\b|\d+\s*[gp]\b/i.test(line)) return;

    if (mode === "steps") {
      // A heading followed by measured lines means a second ingredient list started
      const next = lines[i + 1] ? stripBullet(lines[i + 1]) : "";
      if (heading.length < 45 && /:$/.test(line) && HAS_QTY.test(next) && !looksLikeStep(next)) {
        mode = "ingredients";
        group = heading;
        return;
      }
      if (!numbered && !looksLikeStep(text) && STARTS_QTY.test(text) && HAS_QTY.test(text) && text.length < 60) {
        addIngredient(text);
        return;
      }
      const step = line.replace(STEP_NUMBER, "").replace(BULLET, "").trim();
      if (numbered) counted++;
      else if (counted > 1 && searchWords.has(i)) return;
      if (stripEmoji(step).length > 7) steps.push(step);
      return;
    }

    if (mode === "notes" && !HAS_QTY.test(text)) return;

    if (looksLikeStep(text) && (mode === "ingredients" || numbered || ingredients.length > 0)) {
      steps.push(text);
      return;
    }
    if (looksLikeIngredient(text, bulleted)) {
      mode = mode || "ingredients";
      addIngredient(text);
      return;
    }
    // Short line with measured lines under it: "White Sauce", "[Chicken]", "For the salmon:"
    const next = lines[i + 1] ? stripBullet(lines[i + 1]) : "";
    if (heading && heading.length < 48 && !/[.!?]$/.test(line)) {
      const marked = /:$/.test(line) || /^[[(].*[\])]$/.test(line);
      const measuredNext = looksLikeIngredient(next, BULLET.test(lines[i + 1] || ""));
      const midList = mode === "ingredients" && group === null && ingredients.length > 0;
      const named = PART_NAME.test(heading) && !NOT_PART.test(heading);
      if ((marked && !/^optional/i.test(heading)) || (measuredNext && (!midList || named))) group = heading;
      else if (mode === "ingredients") addIngredient(text);
    } else if (mode === "ingredients" && ingredients.length > 0 && text.length > 40) {
      steps.push(text);
    }
  });

  const groups = ingredients.filter((g) => g.items.length);
  const count = groups.reduce((n, g) => n + g.items.length, 0);
  // Two stray lines aren't a recipe: leave the caption to speak for itself
  if (count < 3) return { ingredients: [], steps: [] };
  return { ingredients: groups, steps: steps.map((s) => withoutTags(s)).filter(Boolean) };
}

// "460 calories | 70g protein" -> { cal: 460, protein: 70 }
export function parseMacros(caption) {
  const text = plain(String(caption || ""));
  const num = (re, lo, hi) => {
    const m = text.match(re);
    const n = m && Number(m[1] || m[2]);
    return n >= lo && n <= hi ? n : null;
  };
  return {
    cal: num(/(\d{2,4})\s*(?:k?cals?\b|calories|kcal)|calories?\s*[:\-–—]?\s*(\d{2,4})\b/i, 40, 1800),
    protein: num(/(\d{1,3}(?:\.\d)?)\s*g?\s*(?:of\s+)?protein\b|protein\s*[:\-–—]?\s*(\d{1,3}(?:\.\d)?)\s*g/i, 3, 150),
  };
}

// Best guess at a name when nothing better is known: the first line that isn't filler
export function guessTitle(caption, account) {
  for (const line of captionLines(plain(String(caption || "")))) {
    if (PROMO.test(line) && (line.length < 90 || /^\W*(?:comment|dm|follow)\b/i.test(line))) continue;
    const t = stripEmoji(withoutTags(line)).split(/(?<=[.!?])\s|\s[|–—]\s/)[0].replace(/^[\s\-–•:]+|[\s\-–•:.!]+$/g, "");
    if (t.length >= 4) return t.length > 70 ? `${t.slice(0, 67).replace(/\s+\S*$/, "")}…` : t;
  }
  return account ? `Video by ${account}` : "Untitled video";
}

// Muse's export: "1. @name (Full Name)\nAccount: …\nReel link: …\n\nCaption:\n\n…"
export function parseMuseExport(text) {
  return String(text || "")
    .split(/\n(?=(?:#+\s*)?\d{1,4}\.\s+@)/)
    .slice(1)
    .map((block) => {
      const account = (block.match(/@[\w.]+/) || [""])[0];
      const link = (block.match(/https:\/\/www\.instagram\.com\/[^\s)>\]]+/) || [null])[0];
      const caption = (block.split(/\**Caption:?\**:?\s*\n?/i)[1] || "").trim();
      return { account, link, caption };
    })
    .filter((x) => x.link || x.caption);
}
