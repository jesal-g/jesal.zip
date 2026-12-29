import Button from "./Button";
import "./state.css";

// What a window or pane says while it has nothing to show, always in the same place and the same way.
const Middle = ({ className = "", ...rest }) => (
  <div className={`grid h-full min-h-[8rem] place-content-center justify-items-center gap-4 p-6 text-center font-sans text-gray-700 ${className}`} {...rest} />
);

// Only shows once it takes a moment, so nothing flickers when it's quick
export const Loading = ({ children = "Loading…" }) => <Middle role="status" className="state-slow">{children}</Middle>;

// Something didn't load. children: what, in words. onRetry: tries it again
export const Trouble = ({ children, onRetry }) => (
  <Middle role="alert">
    <p className="max-w-prose">{children}</p>
    {onRetry && <Button onClick={onRetry} className="font-mono">Try again</Button>}
  </Middle>
);

// A list with nothing in it. children: why, and what to do next. action: {label, run}
export const Nothing = ({ children, action }) => (
  <li className="col-span-full grid justify-items-start gap-3 p-5 font-sans text-gray-700">
    <p>{children}</p>
    {action && <Button onClick={action.run} className="font-mono">{action.label}</Button>}
  </li>
);
