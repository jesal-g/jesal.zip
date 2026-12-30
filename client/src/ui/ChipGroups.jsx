import { PRESS } from "./Button";
import Link from "./Link";
import { Chip } from "./Tag";

// Groups of filters you can stack, with how many you'd see after picking each (ui/filters.js does the counting)
//   groups  [{id, label, match, tags: [{id, label}]}]
//   picked  a Set of tag ids
export const ChipGroups = ({ groups, picked, counts, onToggle }) => (
  <div className="grid gap-3">
    {groups.map((g) => (
      <fieldset key={g.id}>
        <legend className="mb-1.5 text-small text-gray-700">{g.label}</legend>
        <div className="flex flex-wrap gap-1.5">
          {g.tags.map((t) => (
            <Chip key={t.id} on={picked.has(t.id)} count={counts[t.id]} onClick={() => onToggle(t.id)}>{t.label}</Chip>
          ))}
        </div>
      </fieldset>
    ))}
  </div>
);

// What you're filtering by, above the list. says: how many are left, like "4 recipes"
export const PickedChips = ({ picked, says, labelOf, onToggle, onClear }) =>
  picked.size > 0 && (
    <div className="flex flex-wrap items-center gap-1.5 text-small">
      <span className="mr-1">{says}</span>
      {[...picked].map((id) => (
        <button key={id} type="button" onClick={() => onToggle(id)} aria-label={`Remove filter ${labelOf(id)}`}
          className={`rounded-full bg-blue-600 px-2.5 py-1 text-white hover:bg-blue-700 active:bg-blue-800 ${PRESS}`}>
          {labelOf(id)} ×
        </button>
      ))}
      <Link onClick={onClear} className="px-1.5 py-1">Clear</Link>
    </div>
  );
