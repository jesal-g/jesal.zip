import { useDesktopSize } from "./layout";

const SIGNS = {
  close: "M2 2l4 4M6 2L2 6",
  minimize: "M1.5 4h5",
  expand: "M4.6 1.8h1.6v1.6M3.4 6.2H1.8V4.6M6 2L4.6 3.4M2 6l1.4-1.4",
};
const COLOR = { close: "bg-light-red", minimize: "bg-light-yellow", expand: "bg-light-green" };

// run: what it does. Without it the dot is dimmed and can't be pressed.
const DotButton = ({ sign, label, run }) => (
  <button type="button" aria-label={label} onClick={run} disabled={!run}
    className="group/dot grid h-10 w-9 shrink-0 place-items-center focus:outline-none sm:h-7 sm:w-5">
    <span className={`grid h-3.5 w-3.5 place-items-center rounded-full group-active/dot:brightness-75 group-focus-visible/dot:ring-2 group-focus-visible/dot:ring-white sm:h-3 sm:w-3 ${run ? COLOR[sign] : "bg-gray-600"}`}>
      {run && (
        <svg viewBox="0 0 8 8" aria-hidden="true" className="h-2.5 w-2.5 fill-none stroke-black/70 stroke-1 opacity-0 group-hover/dots:opacity-100 group-focus-visible/dot:opacity-100">
          <path d={SIGNS[sign]} />
        </svg>
      )}
    </span>
  </button>
);

// The bar across the top of every window. name: what the buttons say they close, minimize or expand
const TitleBar = ({ title, name = title, close, minimize, expand, expanded, className = "", ...rest }) => {
  const { phone } = useDesktopSize();
  return (
    <div className={`flex h-10 shrink-0 items-center gap-2 bg-gray-800 px-3 text-white sm:h-7 sm:gap-3 ${className}`} {...rest}>
      <div className="group/dots -ml-2.5 flex shrink-0 sm:-ml-1 sm:w-[68px]">
        <DotButton sign="close" label={`Close ${name}`} run={close} />
        <DotButton sign="minimize" label={`Minimize ${name}`} run={minimize} />
        <DotButton sign="expand" label={expanded ? `Put ${name} back` : `Expand ${name}`} run={expand} />
      </div>
      <h1 className="min-w-0 flex-1 select-none truncate text-center text-small sm:text-sm">{title}</h1>
      <div className={`shrink-0 ${phone ? "w-5" : "w-16"}`} />
    </div>
  );
};

export default TitleBar;
