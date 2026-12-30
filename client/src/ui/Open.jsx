import { tint } from "./colors";
import { BigTitle } from "./Title";
import "./open.css";

// What you opened from the list. It scrolls by itself, and starts with an OpenHeader.
export const Open = ({ className = "", ...rest }) => <article tabIndex={-1} className={`open-item h-full overflow-y-auto outline-none ${className}`} {...rest} />;

// Its header, in the color of its category
//   label    the category in words, where there's no way back in its place
//   back     where Back goes in words, like "list", and onBack does it. backAlways: in a wide window too
//   actions  small buttons on the right (HeaderButton)
//   facts    what's worth knowing at a glance, on one line under the name
export const OpenHeader = ({ color, label, title, back = "list", onBack, backAlways = false, actions, facts, children }) => (
  <header className="px-4 pb-5 pt-3 @sm/window:px-6" style={{ background: tint(color) }}>
    <div className={`${onBack || actions ? "flex" : "hidden @lg/window:flex"} min-h-9 items-center justify-between gap-2 text-sm`}>
      {onBack && <button type="button" onClick={onBack} className={`-ml-2 rounded px-2 py-2 hover:bg-white/60 active:bg-white ${backAlways ? "" : "@lg/window:hidden"}`}>‹ Back to {back}</button>}
      <span className="hidden @lg/window:block">{label}</span>
      <span className="-mr-2 flex gap-1">{actions}</span>
    </div>
    <BigTitle className="mt-1">{title}</BigTitle>
    <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm empty:hidden">{facts}</p>
    {children}
  </header>
);

export const HeaderButton = (props) => <button type="button" className="rounded px-2 py-2 hover:bg-white/60 active:bg-white" {...props} />;

// When nothing is open: the name of where you are
export const NothingOpen = ({ title, children }) => (
  <div className="grid h-full place-content-center justify-items-center p-8 text-center">
    <BigTitle className="text-[clamp(2rem,4vw,3.5rem)]">{title}</BigTitle>
    <div className="mt-4 max-w-prose font-sans text-gray-700">{children}</div>
  </div>
);
