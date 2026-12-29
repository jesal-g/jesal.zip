import { useState } from "react";
import Button from "../ui/Button";
import Link from "../ui/Link";
import { TextArea } from "../ui/fields";
import { keepDraft, readDraft } from "./drafts";
import { ingredientsToText, stepsToText, textToRecipe } from "./recipe";

const Box = ({ id, label, hint, value, onChange, rows, placeholder }) => (
  <label className="grid gap-1">
    <span className="text-lg font-bold">{label}</span>
    <span className="font-sans text-sm text-gray-700">{hint}</span>
    <TextArea id={id} value={value} onChange={(e) => onChange(e.target.value)} rows={rows} placeholder={placeholder} className="resize-y @sm/window:text-base" />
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
        <Button type="submit" disabled={busy || !(draft.ingredients.trim() || draft.steps.trim())}>{busy ? "Saving…" : "Save"}</Button>
        <Button look="second" onClick={close} disabled={busy}>Cancel</Button>
        {canReset && (
          <Link onClick={() => save(null)} disabled={busy} className="px-1 py-2 @sm/window:ml-auto">Use the caption&apos;s version</Link>
        )}
      </div>
    </form>
  );
};

export default RecipeEditor;
