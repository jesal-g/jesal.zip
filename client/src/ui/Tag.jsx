import { PRESS } from "./Button";
import { dot, tint } from "./colors";

// A small fact about something: Easy, Two Pointers. color: a name from colors.js
export const Tag = ({ color = "gray", children }) => (
  <span className="whitespace-nowrap rounded-full px-2.5 py-0.5 text-small text-gray-900" style={{ background: tint(color) }}>{children}</span>
);

// A tag you can switch on and off, for filters
export const Chip = ({ on, onClick, children, count, ...rest }) => (
  <button type="button" onClick={onClick} aria-pressed={on}
    className={`rounded-full border px-2.5 py-1 text-small ${PRESS} focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
      on ? "border-blue-600 bg-blue-600 text-white active:bg-blue-700" : `border-gray-300 bg-white hover:border-gray-800 active:bg-gray-200 ${count === 0 ? "border-dashed text-gray-600" : ""}`
    }`} {...rest}>
    {children}
    {count !== undefined && <span className={`ml-1.5 tabular-nums ${on ? "" : "text-gray-600"}`}>{count}</span>}
  </button>
);

export const Dot = ({ color, className = "", ...rest }) => (
  <span className={`inline-block h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-white/70 ${className}`} style={{ background: dot(color) }} {...rest} />
);
