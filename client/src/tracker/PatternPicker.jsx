import { useState } from "react";
import Button from "../ui/Button";
import { Input, Select } from "../ui/fields";

const NEW = "__new__";

// Pick an existing pattern or type a new one. Calls onDone(name) or onCancel().
const PatternPicker = ({ patterns, initial, onDone, onCancel, doneLabel = "Save" }) => {
  const [choice, setChoice] = useState(patterns.includes(initial) ? initial : patterns[0]);
  const [name, setName] = useState("");
  const value = choice === NEW ? name.trim() : choice;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Select value={choice} onChange={(e) => setChoice(e.target.value)} aria-label="Pattern">
        {patterns.map((p) => <option key={p} value={p}>{p}</option>)}
        <option value={NEW}>New pattern…</option>
      </Select>
      {choice === NEW && <Input value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Pattern name" aria-label="New pattern name" />}
      <Button onClick={() => value && onDone(value)} disabled={!value}>{doneLabel}</Button>
      <Button look="second" onClick={onCancel}>Cancel</Button>
    </div>
  );
};

export default PatternPicker;
