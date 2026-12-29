import { lazy, Suspense } from "react";
import Home from "../home/Home";
import { APP_WINDOWS, appFor } from "./apps";
import { useDesktopSize } from "./layout";
import { useUrl } from "./router";
import { useSessionCounts } from "./session";
import { useWindows } from "./windows";

// p5 is most of the bundle; load it separately so windows show right away
const ReactiveBackground = lazy(() => import("./ReactiveBackground"));
const APPS = {
  tracker: lazy(() => import("../tracker/TrackerApp")),
  drill: lazy(() => import("../tracker/drill/DrillApp")),
  dashboards: lazy(() => import("../dashboards/DashboardsApp")),
};

// The whole site: one background, the files on home, and a window for each app you've opened.
// An app starts the first time you go to it and stays as you left it until its window is closed.
const Desktop = () => {
  const windows = useWindows();
  const { phone } = useDesktopSize();
  const signIns = useSessionCounts();
  const here = appFor(new URL(useUrl(), window.location.href).pathname) === "home";

  return (
    <div className="fixed inset-0 isolate overflow-hidden">
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <Suspense fallback={null}>
          <ReactiveBackground />
        </Suspense>
      </div>
      {(here || !phone) && <Home here={here} />}
      {APP_WINDOWS.filter((id) => windows[id].live).map((id) => {
        const App = APPS[id];
        return (
          <Suspense key={`${id}-${signIns[id]}`} fallback={null}>
            <App url={windows[id].url} />
          </Suspense>
        );
      })}
    </div>
  );
};

export default Desktop;
