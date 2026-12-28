import { lazy, Suspense } from "react";
import { goToTracker, onLeetHost } from "./tracker/host";

// leet.jesal.zip points to jesal.zip/tracker (see tracker/host.js for the one exception)
const isLeet = typeof window !== "undefined" && onLeetHost();
const leaving = isLeet && goToTracker();
const Page = isLeet
  ? lazy(() => import("./tracker/TrackerApp.jsx"))
  : lazy(() => import("./App.jsx"));

if (isLeet) document.title = "tracker · jesal.zip";

const Root = () =>
  leaving ? null : (
    <Suspense fallback={null}>
      <Page />
    </Suspense>
  );

export default Root;
