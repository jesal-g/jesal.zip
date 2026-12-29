import { useCallback, useEffect, useRef, useState } from "react";
import Window from "../desktop/Window";
import folder from "../desktop/icons/folder.png";
import { useSession } from "../desktop/session";
import Dashboard from "./Dashboard";
import * as api from "./api";
import Button from "../ui/Button";

const HOME = "/dashboards";
const slugOf = (url) => (url.match(/^\/dashboards\/([a-z0-9-]+)/) || [])[1] || null;
// The open post is "#DheLSeEzzQO" at the end of the address, or "/DheLSeEzzQO" in a link you shared
const postOf = (url) => {
  try {
    return decodeURIComponent((url.match(/#(.*)$/) || [])[1] || (url.match(/^\/dashboards\/[a-z0-9-]+\/([\w-]+)/) || [])[1] || "");
  } catch {
    return "";
  }
};

// jesal.zip/dashboards lists the dashboards; /dashboards/<slug> is one of them, and /dashboards/<slug>/<post>
// a link to one post. Visitors only get public ones, and only to look at.
// url: the address this window is on
const DashboardsApp = ({ url }) => {
  const [state, setState] = useState({ view: "loading" });
  const current = slugOf(url);
  const { turn } = useSession();

  const latest = useRef(0); // only the newest load counts, however slow an older one was
  const load = useCallback(async () => {
    const turn = ++latest.current;
    const show = (next) => turn === latest.current && setState(next);
    // Signing in again reads the open dashboard again without closing it
    setState((now) => (current && now.slug === current ? now : { view: "loading" }));
    try {
      if (current) show({ view: "dashboard", slug: current, ...(await api.getDashboard(current)) });
      else show({ view: "hub", dashboards: await api.getDashboards() });
    } catch (e) {
      show(e.status === 401 ? { view: "locked" } : { view: "error", message: e.message });
    }
  }, [current]);

  useEffect(() => {
    load();
  }, [load, turn]);

  const setItems = (change) => setState((now) => ({ ...now, items: typeof change === "function" ? change(now.items) : change }));

  if (state.view === "locked") return null; // the sign-in window is up (desktop/SignIn.jsx)
  if (state.view === "dashboard" && state.slug === current) {
    return <Dashboard key={current} dashboard={state.dashboard} items={state.items} setItems={setItems} canEdit={state.canEdit} api={api} open={postOf(url)} />;
  }

  const path = [{ label: "jesal.zip", href: "/" }, { label: "dashboards", href: current ? HOME : undefined }, ...(current ? [{ label: current }] : [])];
  return (
    <Window id="dashboards" title={`dashboards${current ? `/${current}` : ""}`} tab={`${current || "dashboards"} · jesal.zip`} path={path}>
      <div className="h-full overflow-y-auto p-5 @sm/window:p-8">
        {(state.view === "loading" || state.view === "dashboard") && <p role="status">Loading…</p>}
        {state.view === "error" && (
          <div className="grid justify-items-start gap-3">
            <p>{state.message}</p>
            <Button onClick={load}>Try again</Button>
          </div>
        )}
        {state.view === "hub" && (
          <ul className="flex flex-wrap gap-6">
            {!state.dashboards.length && <li className="font-sans text-gray-700">Nothing here yet.</li>}
            {state.dashboards.map((d) => (
              <li key={d.slug}>
                <a href={`${HOME}/${d.slug}`} className="grid w-36 justify-items-center gap-1 rounded p-3 text-center hover:bg-gray-100 focus-visible:bg-gray-100">
                  <img src={folder} alt="" className="h-20 w-20 [image-rendering:pixelated]" />
                  <span className="mt-1">{d.title}</span>
                  <span className="text-small text-gray-600">{d.count} saved</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Window>
  );
};

export default DashboardsApp;
