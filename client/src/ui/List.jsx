import { inWideWindow } from "../desktop/wide";
import { Dot } from "./Tag";
import { tint } from "./colors";

// The list in the middle of an app. The arrow keys go through it, and beside what's open they open each one too.
export const List = ({ innerRef, onSelect, children, ...rest }) => {
  const onKeyDown = (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    const list = e.currentTarget;
    const buttons = [...list.querySelectorAll("button[data-id]")];
    const next = buttons[buttons.indexOf(document.activeElement) + (e.key === "ArrowDown" ? 1 : -1)];
    if (!next) return;
    e.preventDefault();
    next.focus();
    if (inWideWindow(list)) onSelect(next.dataset.id);
  };
  return <ul ref={innerRef} onKeyDown={onKeyDown} className="min-h-0 flex-1 overflow-y-auto" {...rest}>{children}</ul>;
};

// One thing in it: its category's color, its name, and under that where it's from and one fact.
// picture: shown instead of the dot, on a square of its color
// alert: the fact is something to act on, like being late
export const Row = ({ id, active, onSelect, color, title, detail, fact, picture, alert = false }) => (
  <li className="[contain-intrinsic-size:auto_60px] [content-visibility:auto]">
    <button type="button" data-id={id} onClick={() => onSelect(id)} aria-current={active || undefined}
      className={`flex w-full items-start gap-3 border-b border-gray-100 px-3 py-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-500 ${active ? "bg-blue-600 text-white active:bg-blue-700" : "hover:bg-gray-100 active:bg-gray-200"}`}>
      {picture ? <span className="relative h-10 w-10 shrink-0 overflow-hidden rounded" style={{ background: tint(color) }}>{picture}</span> : <Dot color={color} className="mt-1.5" />}
      <span className="min-w-0 flex-1">
        <span className="block text-[0.9375rem] leading-snug [overflow-wrap:anywhere]">{title}</span>
        <span className={`mt-0.5 flex justify-between gap-3 text-small ${active ? "text-white" : "text-gray-600"}`}>
          <span className="flex min-w-0 items-center gap-2 truncate">{detail}</span>
          {fact && <span className={`shrink-0 tabular-nums ${alert && !active ? "text-red-700" : ""}`}>{fact}</span>}
        </span>
      </span>
    </button>
  </li>
);

// A gray strip that starts a part of the list
export const Strip = ({ children, right }) => (
  <li className="flex items-center justify-between gap-3 border-b border-gray-200 bg-gray-100 px-3 py-[5px] text-small leading-[1.1875rem] text-gray-700">
    <span className="min-w-0">{children}</span>
    {right && <span className="shrink-0">{right}</span>}
  </li>
);
