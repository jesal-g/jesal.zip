// A post's recipe: the one you wrote if there is one, otherwise whatever the caption gives.
// Shape everywhere: { ingredients: [{ group, items: [] }], steps: [] }
import { parseCaption } from "./parse.js";

export const recipeOf = (item) => item.recipe || parseCaption(item.caption);
export const hasRecipe = (r) => r.ingredients.length > 0 || r.steps.length > 0;

// The editor is two text boxes, one line per ingredient or step. "Sauce:" starts a section.
export const ingredientsToText = (ingredients) =>
  ingredients.map((g) => [...(g.group ? [`${g.group}:`] : []), ...g.items].join("\n")).join("\n\n");
export const stepsToText = (steps) => steps.join("\n");

const lines = (text) =>
  String(text || "")
    .split("\n")
    .map((line) => line.replace(/^\s*(?:[-–•*]\s+|\d{1,2}[.)]\s+)/, "").trim())
    .filter(Boolean);

export function textToRecipe(ingredientsText, stepsText) {
  const ingredients = [];
  for (const line of lines(ingredientsText)) {
    if (/^[^:]+:$/.test(line)) ingredients.push({ group: line.slice(0, -1).trim(), items: [] });
    else {
      if (!ingredients.length) ingredients.push({ group: "", items: [] });
      ingredients[ingredients.length - 1].items.push(line);
    }
  }
  return { ingredients: ingredients.filter((g) => g.items.length), steps: lines(stepsText) };
}

const text = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const list = (v, count, max) => (Array.isArray(v) ? v : []).slice(0, count).map((x) => text(x, max)).filter(Boolean);

// Shape check for the API. Nothing usable -> null, which goes back to the caption's version.
export function cleanRecipe(r) {
  const recipe = {
    ingredients: (Array.isArray(r?.ingredients) ? r.ingredients : [])
      .slice(0, 20)
      .map((g) => ({ group: text(g?.group, 80), items: list(g?.items, 80, 300) }))
      .filter((g) => g.items.length),
    steps: list(r?.steps, 80, 1500),
  };
  return hasRecipe(recipe) ? recipe : null;
}
