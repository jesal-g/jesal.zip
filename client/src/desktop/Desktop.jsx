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
import { LOAD } from "./load";
import { useUrl } from "./router";
import { useSession } from "./session";
import SignIn from "./SignIn";
import { useTabIcon } from "./tabIcon";
import { useWindows } from "./windows";
import Window from "./Window";
import { Loading } from "../ui/State";

// p5 is most of the bundle; load it separately so windows show right away
const ReactiveBackground = lazy(() => import("./ReactiveBackground"));
const APPS = Object.fromEntries(Object.entries(LOAD).map(([id, load]) => [id, lazy(load)]));

// An app's window while the app itself loads, so there's something the moment you open it
const Starting = ({ id, url }) => {
  const parts = new URL(url, window.location.href).pathname.split("/").filter(Boolean);
  const names = id === "tracker" && parts.length < 2 ? ["tracker", "today"] : id === "drill" ? ["tracker", "drills"] : id === "music" && parts.length < 2 ? ["music", "recent"] : parts.slice(0, 2);
  return (
    <Window id={id} title={names.join("/")} path={[{ label: "jesal.zip", href: "/" }, ...names.map((label) => ({ label }))]}>
      <Loading />
    </Window>
  );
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
            <Suspense key={`${id}-${visit}`} fallback={<Starting id={id} url={windows[id].url} />}>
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
