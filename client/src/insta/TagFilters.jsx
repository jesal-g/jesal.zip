import { Chip } from "../ui/Tag";

const TagFilters = ({ groups, picked, counts, onToggle }) => (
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

export default TagFilters;
