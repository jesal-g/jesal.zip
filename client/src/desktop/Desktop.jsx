import { lazy, Suspense } from "react";
import Home from "../home/Home";
import { APP_WINDOWS, PRIVATE, appFor } from "./apps";
import { useKeepUp } from "../home/news";
import { useUnzipped } from "../home/zip";
import Search from "../search/Search";
import { Dock } from "./Dock";
import MenuBar from "./MenuBar";
import NotFound from "./NotFound";
import Notices from "./Notices";
import { useDesktopSize } from "./layout";
import { useUrl } from "./router";
import { useSession } from "./session";
import SignIn from "./SignIn";
import { useTabIcon } from "./tabIcon";
import { useWindows } from "./windows";

// p5 is most of the bundle; load it separately so windows show right away
const ReactiveBackground = lazy(() => import("./ReactiveBackground"));
const APPS = {
  tracker: lazy(() => import("../tracker/TrackerApp")),
  drill: lazy(() => import("../tracker/drill/DrillApp")),
  dashboards: lazy(() => import("../dashboards/DashboardsApp")),
};

// The whole site: one background, the menu bar and the dock, the files on home, and a window for each app you've opened.
// An app starts the first time you go to it and stays as you left it until its window is closed.
const Desktop = () => {
  const windows = useWindows();
  const { phone } = useDesktopSize();
  const { signedIn, lapsed, visit } = useSession();
  const unzipped = useUnzipped();
  const app = appFor(new URL(useUrl(), window.location.href).pathname);
  const here = app === "home";
  useTabIcon(app);
  useKeepUp(app);

  return (
    <div className="fixed inset-0 isolate overflow-hidden">
      <div className="absolute inset-0 -z-10" aria-hidden="true">
        <Suspense fallback={null}>
          <ReactiveBackground />
        </Suspense>
      </div>
      <MenuBar />
      <main data-app={here || !app ? undefined : ""} className="absolute inset-0 isolate z-0">
        {app && (here || !phone) && <Home here={here} />}
        {APP_WINDOWS.filter((id) => windows[id].live && (signedIn || lapsed || !PRIVATE.includes(id))).map((id) => {
          const App = APPS[id];
          return (
            <Suspense key={`${id}-${visit}`} fallback={null}>
              <App url={windows[id].url} />
            </Suspense>
          );
        })}
        {!app && <NotFound />}
      </main>
      {(unzipped || !here) && <Dock />}
      <SignIn />
      <Search />
      <Notices />
    </div>
  );
};

export default Desktop;
