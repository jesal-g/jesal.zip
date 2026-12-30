// Parts of something that take turns where there's only room for one at a time.
//   tabs    [[id, label]]
//   onOpen  (id, the tab's own element)
export const Tabs = ({ tabs, at, onOpen, className = "" }) => (
  <div className={`flex shrink-0 border-b border-gray-200 bg-white text-sm ${className}`} role="tablist">
    {tabs.map(([id, label]) => (
      <button key={id} type="button" role="tab" aria-selected={at === id} onClick={(e) => onOpen(id, e.currentTarget)}
        className={`flex-1 py-3 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 active:bg-gray-200 ${at === id ? "border-b-2 border-gray-800 font-bold" : "text-gray-700"}`}>
        {label}
      </button>
    ))}
  </div>
);
