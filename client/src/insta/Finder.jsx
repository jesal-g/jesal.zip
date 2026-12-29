import { lazy, Suspense } from "react";
import "./insta.css";

const ReactiveBackground = lazy(() => import("../components/ReactiveBackground"));

// The window all dashboards live in. It fills the browser window whatever its size, and only its
// panes scroll. `path` is the trail along the bottom, like Finder's path bar: [{label, href?}]
const Finder = ({ title, path = [], status, background = true, children }) => (
  <div className="insta-window fixed inset-0 font-mono text-gray-900 sm:p-4 lg:p-6">
    {background && (
      <div className="absolute inset-0 -z-10 bg-[#ffee99]" aria-hidden="true">
        <Suspense fallback={null}>
          <ReactiveBackground />
        </Suspense>
      </div>
    )}
    <div className="relative flex h-full flex-col overflow-hidden bg-white shadow-lg sm:rounded-lg">
      <div className="flex shrink-0 items-center gap-3 bg-gray-800 px-3 py-1.5 text-white">
        <div className="flex w-16 shrink-0 gap-2" aria-hidden="true">
          <span className="h-3 w-3 rounded-full bg-red-500" />
          <span className="h-3 w-3 rounded-full bg-yellow-500" />
          <span className="h-3 w-3 rounded-full bg-green-500" />
        </div>
        <h1 className="min-w-0 flex-1 truncate text-center text-sm">{title}</h1>
        <div className="w-16 shrink-0" />
      </div>
      <div className="min-h-0 flex-1">{children}</div>
      <div className="hidden shrink-0 items-center gap-4 border-t border-gray-200 bg-gray-100 px-3 py-1.5 text-xs text-gray-700 sm:flex">
        <nav aria-label="Path" className="flex min-w-0 flex-1 gap-1.5 overflow-hidden whitespace-nowrap">
          {path.map((p, i) => (
            <span key={i} className={`flex gap-1.5 ${i === path.length - 1 ? "min-w-0" : "shrink-0"}`}>
              {i > 0 && <span className="text-gray-400">›</span>}
              {p.href ? (
                <a href={p.href} className="hover:underline focus-visible:underline">{p.label}</a>
              ) : (
                <span className="truncate">{p.label}</span>
              )}
            </span>
          ))}
        </nav>
        {status && <span className="shrink-0">{status}</span>}
      </div>
    </div>
  </div>
);

export default Finder;
