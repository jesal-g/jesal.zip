import { useState } from "react";
import Button from "../ui/Button";
import PatternPicker from "./PatternPicker";
import ProblemSearch from "./ProblemSearch";

// The box above the list of patterns for putting any NeetCode problem under one. onAdd(problem, pattern)
const AddToPattern = ({ t, onAdd, onClose }) => {
  const [adding, setAdding] = useState(null); // the problem you picked
  const { entries, patterns } = t.patterns;
  const here = adding && entries.find((p) => p.id === adding.id);
  return (
    <div onKeyDown={(e) => e.key === "Escape" && onClose()} className="grid max-h-[60cqh] shrink-0 gap-2 overflow-y-auto border-b border-gray-200 bg-gray-100 p-3">
      {!adding ? (
        <>
          <ProblemSearch catalog={t.catalog} onPick={setAdding} label="Add a problem to a pattern" autoFocus />
          <Button look="second" onClick={onClose} className="justify-self-start">Cancel</Button>
        </>
      ) : (
        <>
          <p className="text-sm">
            <b>{adding.title}</b>
            {here?.listed && <span className="text-small text-gray-600"> · already listed, this moves it</span>}
          </p>
          <PatternPicker patterns={patterns} initial={here?.pattern || adding.pattern} doneLabel="Add" onDone={(name) => onAdd(adding, name)} onCancel={onClose} />
        </>
      )}
    </div>
  );
};

export default AddToPattern;
