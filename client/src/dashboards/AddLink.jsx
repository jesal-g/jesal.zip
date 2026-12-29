import { useRef, useState } from "react";
import Button from "../ui/Button";
import { Input } from "../ui/fields";

// Paste a link, get a recipe. onAdd saves it and opens it; the rest of the work shows on the recipe itself
const AddLink = ({ one, onAdd, onClose }) => {
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const box = useRef(null);
  const submit = async (e) => {
    e.preventDefault();
    if (busy || !link.trim()) return;
    setBusy(true);
    setError("");
    try {
      await onAdd(link.trim());
      onClose();
    } catch (err) {
      setError(err.message);
      setBusy(false);
      box.current.focus();
    }
  };
  return (
    <form onSubmit={submit} onKeyDown={(e) => e.key === "Escape" && onClose()} className="grid gap-2 border-b border-gray-200 bg-gray-100 p-3">
      <label htmlFor="add-link" className="text-sm">Add a {one} from YouTube or Instagram</label>
      <Input inputRef={box} id="add-link" value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste a link" inputMode="url" autoComplete="off" autoFocus className="w-full" />
      {error && <p role="alert" className="font-sans text-sm text-red-700">{error}</p>}
      <div className="flex gap-2">
        <Button type="submit" disabled={busy || !link.trim()}>{busy ? "Adding…" : "Add"}</Button>
        <Button look="second" onClick={onClose}>Cancel</Button>
      </div>
    </form>
  );
};

export default AddLink;
