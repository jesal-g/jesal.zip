import { useLayoutEffect, useRef } from "react";
import { Dot } from "./Tag";

// How an app with a lot in it is laid out: what there is on the left, a list of it, and what's open. In a narrow
// window it's one at a time, with the left side as a strip along the top.
//   open   something is open
//   whole  the list and what's open use the same space, one at a time, in a wide window too
//   label  what the list is called, for screen readers
//   at     which of the names on the left you're on. The strip along the top scrolls to it
export const Panes = ({ side, sideLabel, list, label, pane, open, at, whole = false }) => {
  const names = useRef(null);
  useLayoutEffect(() => {
    const strip = names.current;
    const on = strip.querySelector('[aria-current="page"], [aria-pressed="true"]');
    if (on) strip.scrollLeft = on.offsetLeft - (strip.clientWidth - on.offsetWidth) / 2;
  }, [at, open]);
  return (
    <div className="grid h-full grid-cols-1 grid-rows-[auto_minmax(0,1fr)] @lg/window:grid-cols-[230px_clamp(290px,26cqw,360px)_minmax(0,1fr)] @lg/window:grid-rows-1">
      <aside ref={names} aria-label={sideLabel} className={`${open ? "hidden" : "flex"} gap-1 overflow-x-auto border-b border-gray-200 bg-gray-100 p-2 @lg/window:flex @lg/window:flex-col @lg/window:gap-0 @lg/window:overflow-y-auto @lg/window:overflow-x-hidden @lg/window:border-b-0 @lg/window:border-r @lg/window:p-3`}>
        {side}
      </aside>
      <section aria-label={label} className={`${open ? "hidden" : "flex"} min-h-0 flex-col border-gray-200 ${whole ? "@lg/window:col-span-2" : "@lg/window:flex @lg/window:border-r"}`}>
        {list}
      </section>
      <section className={`${open ? "block" : "hidden"} row-span-2 min-h-0 @lg/window:row-span-1 ${whole ? "@lg/window:col-span-2" : "@lg/window:block"}`}>
        {pane}
      </section>
    </div>
  );
};

// One of the names on the left, with how many are in it. With href it's a page of its own
export const SideButton = ({ active, color, label, count, href, ...rest }) => {
  const Tag = href ? "a" : "button";
  return (
    <Tag {...(href ? { href, "aria-current": active ? "page" : undefined } : { type: "button", "aria-pressed": active })} {...rest}
      className={`flex shrink-0 items-center gap-2 rounded px-2.5 py-2 text-left text-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 @lg/window:w-full @lg/window:py-1 ${active ? "bg-blue-600 text-white active:bg-blue-700" : "hover:bg-gray-200 active:bg-gray-300"}`}>
      {color && <Dot color={color} />}
      <span className="flex-1 whitespace-nowrap @lg/window:whitespace-normal">{label}</span>
      {count !== undefined && <span className={`tabular-nums ${active ? "text-white" : "text-gray-600"}`}>{count}</span>}
    </Tag>
  );
};

// The filters under the names. Only beside the list: in a narrow window they're behind a button above it
export const SideFilters = ({ children }) => (
  <div className="mt-2 hidden border-t border-gray-300 px-1 pb-4 pt-2.5 @lg/window:block">{children}</div>
);

// Something to do rather than somewhere to go, like "Add a link"
export const SIDE_ACTION = "flex shrink-0 items-center whitespace-nowrap rounded px-2.5 py-2 text-left text-sm text-gray-700 hover:bg-gray-200 active:bg-gray-300 @lg/window:py-1";
