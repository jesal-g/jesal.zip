export const Chip = ({ on, onClick, children, count, ...rest }) => (
  <button type="button" onClick={onClick} aria-pressed={on}
    className={`rounded-full border px-2.5 py-1 text-[13px] leading-5 ${
      on ? "border-blue-600 bg-blue-600 text-white" : `border-gray-300 bg-white hover:border-gray-800 ${count === 0 ? "border-dashed text-gray-600" : ""}`
    }`} {...rest}>
    {children}
    {count !== undefined && <span className={`ml-1.5 tabular-nums ${on ? "" : "text-gray-600"}`}>{count}</span>}
  </button>
);

export const TagFilters = ({ groups, picked, counts, onToggle }) => (
  <div className="grid gap-3">
    {groups.map((g) => (
      <fieldset key={g.id}>
        <legend className="mb-1.5 text-[13px] text-gray-700">{g.label}</legend>
        <div className="flex flex-wrap gap-1.5">
          {g.tags.map((t) => (
            <Chip key={t.id} on={picked.has(t.id)} count={counts[t.id]} onClick={() => onToggle(t.id)}>{t.label}</Chip>
          ))}
        </div>
      </fieldset>
    ))}
  </div>
);
