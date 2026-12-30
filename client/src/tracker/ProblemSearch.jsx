import { useState } from "react";
import { Field, Input } from "../ui/fields";
import { slugFromInput, titleFromSlug } from "./catalog";
import { levelName } from "./levels";

// Find a NeetCode problem by name. A pasted neetcode.io link or slug also works,
// for problems newer than the built-in list.
const ProblemSearch = ({ catalog, onPick, label, placeholder = "Search NeetCode, e.g. duplicate integer", inputRef, autoFocus, hideLabel = false }) => {
  const [q, setQ] = useState("");
  const results = catalog ? catalog.search(q) : [];
  const typed = slugFromInput(q);
  const extra = typed && !results.some((p) => p.id === typed) && /neetcode\.io|-/.test(q) ? typed : null;
  const pick = (p) => {
    onPick(p);
    setQ("");
  };
  return (
    <div className="grid gap-2 min-w-0">
      <Field label={<span className={hideLabel ? "sr-only" : ""}>{label}</span>}>
        <Input
          inputRef={inputRef}
          autoFocus={autoFocus}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && (results[0] || extra)) {
              e.preventDefault();
              pick(results[0] || { id: extra, site: "neetcode", title: titleFromSlug(extra) });
            }
          }}
          autoComplete="off"
          placeholder={placeholder}
          className="w-full"
        />
      </Field>
      {q.trim() && (
        <ul className="grid gap-1">
          {!catalog && <li className="text-sm text-gray-600">Loading…</li>}
          {results.map((p) => (
            <li key={p.id}>
              <button onClick={() => pick(p)} className="text-left text-sm w-full rounded px-2 py-1 hover:bg-gray-100 active:bg-gray-200">
                <b>{p.title}</b>{" "}
                <span className="text-small text-gray-600">
                  {[levelName(p), p.pattern].filter(Boolean).join(" · ")}
                </span>
              </button>
            </li>
          ))}
          {extra && (
            <li>
              <button
                onClick={() => pick({ id: extra, site: "neetcode", title: titleFromSlug(extra) })}
                className="text-left text-sm w-full rounded px-2 py-1 hover:bg-gray-100 active:bg-gray-200"
              >
                Use <b>{extra}</b> <span className="text-small text-gray-600">(not in the list)</span>
              </button>
            </li>
          )}
          {catalog && !results.length && !extra && (
            <li className="text-sm text-gray-600">No matches. You can also paste a neetcode.io problem link.</li>
          )}
        </ul>
      )}
    </div>
  );
};

export default ProblemSearch;
