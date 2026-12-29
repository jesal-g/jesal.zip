import { useState } from "react";
import { keepDraft, readDraft } from "./drafts";
import { ingredientsToText, stepsToText, textToRecipe } from "./recipe";

const Box = ({ id, label, hint, value, onChange, rows, placeholder }) => (
  <label className="grid gap-1">
    <span className="text-lg font-bold">{label}</span>
    <span className="font-sans text-sm text-gray-700">{hint}</span>
    <textarea id={id} value={value} onChange={(e) => onChange(e.target.value)} rows={rows} placeholder={placeholder}
      className="w-full resize-y rounded border border-gray-400 px-3 py-2 font-sans text-base leading-relaxed placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500" />
  </label>
);

// recipe: what's shown now. canReset: you've written your own over one the caption has.
const RecipeEditor = ({ slug, id, recipe, canReset, onSave, onClose }) => {
  const [draft, setDraft] = useState(
    () => readDraft(slug, id) || { ingredients: ingredientsToText(recipe.ingredients), steps: stepsToText(recipe.steps) }
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const change = (key) => (value) => {
    const next = { ...draft, [key]: value };
    setDraft(next);
    keepDraft(slug, id, next);
  };
  const close = () => {
    keepDraft(slug, id, null);
    onClose();
  };
  const save = async (value) => {
    setBusy(true);
    setError("");
    try {
      await onSave({ recipe: value });
      close();
    } catch (e) {
      setError(`${e.message} What you typed is still here.`);
      setBusy(false);
    }
  };
  const size = (text, least) => Math.min(24, Math.max(least, text.split("\n").length + 1));

  return (
    <form onSubmit={(e) => { e.preventDefault(); save(textToRecipe(draft.ingredients, draft.steps)); }} className="grid gap-6">
      <Box id="edit-ingredients" label="Ingredients" hint="One per line. End a line with a colon to start a section, like Sauce:"
        value={draft.ingredients} onChange={change("ingredients")} rows={size(draft.ingredients, 7)} placeholder={"450 g chicken thighs\n2 cloves garlic\nSauce:\n60 g Greek yogurt"} />
      <Box id="edit-steps" label="Steps" hint="One per line. They number themselves."
        value={draft.steps} onChange={change("steps")} rows={size(draft.steps, 5)} placeholder={"Season the chicken.\nSear 5 minutes a side."} />
      {error && <p role="alert" className="font-sans text-red-700">{error}</p>}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button type="submit" disabled={busy || !(draft.ingredients.trim() || draft.steps.trim())} className="rounded bg-gray-800 px-4 py-2 text-white hover:bg-gray-700 disabled:opacity-40">
          {busy ? "Saving…" : "Save recipe"}
        </button>
        <button type="button" onClick={close} disabled={busy} className="rounded border border-gray-400 px-4 py-2 hover:bg-gray-100">Cancel</button>
        {canReset && (
          <button type="button" onClick={() => save(null)} disabled={busy} className="rounded px-3 py-2 underline hover:bg-gray-100 sm:ml-auto">Use the caption&apos;s version</button>
        )}
      </div>
    </form>
  );
};

export default RecipeEditor;
