import { useEffect, useState } from "react";
import { useKept } from "../desktop/kept";
import Button from "../ui/Button";
import Link from "../ui/Link";
import { RATINGS } from "../ui/ratings";
import { Field, Input, Select, TextArea } from "../ui/fields";
import { niceDate, replay } from "./srs";

// Edit one problem's attempt history and note. Saving recomputes its level and
// next review from the edited history.
const EditPanel = ({ record, onSave, onCancel, onRemove }) => {
  const [sure, setSure] = useState(false);
  useEffect(() => {
    if (!sure) return;
    const id = setTimeout(() => setSure(false), 4000);
    return () => clearTimeout(id);
  }, [sure]);
  // What you've changed so far. If the problem was rated since, that was about an older version, so it's dropped
  const was = JSON.stringify([record.attempts, record.note]);
  const [typed, setTyped] = useKept(`edit/${record.id}`, null);
  const { attempts, note } = typed?.was === was ? typed : { attempts: record.attempts, note: record.note || "" };
  const setAttempts = (list) => setTyped({ was, attempts: list, note });
  const setNote = (text) => setTyped({ was, attempts, note: text });
  const update = (i, field, value) => setAttempts(attempts.map((a, j) => (j === i ? { ...a, [field]: value } : a)));
  const valid = attempts.length > 0 && attempts.every((a) => /^\d{4}-\d{2}-\d{2}$/.test(a.date));
  const preview = valid ? replay(record, attempts) : null;

  const save = async () => {
    if (await onSave({ ...preview, note: note.trim() })) setTyped(null);
  };

  return (
    <div className="mt-4 grid max-w-xl gap-3 rounded bg-white p-4 text-sm">
      <h4 className="font-bold">Attempts</h4>
      <ul className="grid gap-2">
        {attempts.map((a, i) => (
          <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
            <Input type="date"
              value={a.date}
              onChange={(e) => update(i, "date", e.target.value)}
              aria-label={`Attempt ${i + 1} date`} />
            <Select
              value={a.result}
              onChange={(e) => update(i, "result", e.target.value)}
              aria-label={`Attempt ${i + 1} result`}>
              {RATINGS.map((r) => <option key={r.result} value={r.result}>{r.label}</option>)}
            </Select>
            <Link onClick={() => setAttempts(attempts.filter((_, j) => j !== i))}>Remove</Link>
          </li>
        ))}
      </ul>
      {attempts.length === 0 && (
        <p className="font-sans text-sm text-gray-700">No attempts left. Cancel, or use Remove to take it out of the tracker.</p>
      )}
      <Field label="Key insight">
        <TextArea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          rows={2} />
      </Field>
      {preview && (
        <p className="font-sans text-sm text-gray-700">
          After saving: level {preview.mastered ? "done" : `${preview.stage}/5`},{" "}
          {preview.mastered ? "mastered" : `next review ${niceDate(preview.next)}`}.
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button onClick={save} disabled={!valid}>Save</Button>
        <Button look="second" onClick={() => { setTyped(null); onCancel(); }}>Cancel</Button>
        <Button look="danger" onClick={sure ? () => { setTyped(null); onRemove(); } : () => setSure(true)} className="ml-auto">
          {sure ? "Remove it for good?" : "Remove from tracker"}
        </Button>
      </div>
    </div>
  );
};

export default EditPanel;
