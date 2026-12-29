import { useCallback, useEffect, useRef, useState } from "react";
import Window from "../desktop/Window";
import { sessionChanged } from "../desktop/session";
import Dashboard from "./Dashboard";
import LoginForm from "../tracker/LoginForm";
import * as api from "./api";

const HOME = "/insta-dashboards";
const slugOf = (url) => (url.match(/^\/insta-dashboards\/([a-z0-9-]+)/) || [])[1] || null;
// "#DheLSeEzzQO" at the end of the address is the open post
const postOf = (url) => {
  try {
    return decodeURIComponent((url.match(/#(.*)$/) || [])[1] || "");
  } catch {
    return "";
  }
};

const FolderIcon = () => (
  <svg viewBox="0 0 96 76" className="h-20 w-24" aria-hidden="true">
    <path d="M4 12a6 6 0 0 1 6-6h24l9 10h43a6 6 0 0 1 6 6v8H4z" fill="#2c938b" />
    <rect x="4" y="22" width="88" height="50" rx="6" fill="#38b2ac" />
  </svg>
);

// jesal.zip/insta-dashboards lists the dashboards; /insta-dashboards/<slug> is one of them.
// url: the address this window is on
const InstaApp = ({ url }) => {
  const [state, setState] = useState({ view: "loading" });
  const current = slugOf(url);

  const latest = useRef(0); // only the newest load counts, however slow an older one was
  const load = useCallback(async () => {
    const turn = ++latest.current;
    const show = (next) => turn === latest.current && setState(next);
    show({ view: "loading" });
    try {
      const session = await api.getSession();
      if (!session.authed) show({ view: "login", configured: session.configured });
      else if (current) show({ view: "dashboard", slug: current, ...(await api.getDashboard(current)) });
      else show({ view: "hub", dashboards: await api.getDashboards() });
    } catch (e) {
      show(e.status === 401 ? { view: "login", configured: true } : { view: "error", message: e.message });
    }
  }, [current]);

  useEffect(() => {
    load();
  }, [load]);

  const signedIn = () => {
    sessionChanged("insta");
    return load();
  };

  if (state.view === "dashboard" && state.slug === current) {
    return <Dashboard key={current} dashboard={state.dashboard} items={state.items} api={api} open={postOf(url)} />;
  }

  const path = [{ label: "jesal.zip", href: "/" }, { label: "insta-dashboards", href: current ? HOME : undefined }, ...(current ? [{ label: current }] : [])];
  return (
    <Window id="insta" title={`insta-dashboards${current ? `/${current}` : ""}`} tab={`${current || "insta dashboards"} · jesal.zip`} path={path}>
      <div className="h-full overflow-y-auto p-5 sm:p-8">
        {(state.view === "loading" || state.view === "dashboard") && <p role="status">Loading…</p>}
        {state.view === "error" && (
          <div className="grid justify-items-start gap-3">
            <p>{state.message}</p>
            <button type="button" onClick={load} className="rounded bg-gray-800 px-4 py-1.5 text-white hover:bg-gray-700">Try again</button>
          </div>
        )}
        {state.view === "login" && (
          <>
            <h2 className="mb-5 font-title text-3xl uppercase leading-none">Sign in</h2>
            {state.configured ? <LoginForm onSignedIn={signedIn} /> : <p className="max-w-prose">The database or login secrets aren&apos;t set up on this deployment.</p>}
          </>
        )}
        {state.view === "hub" && (
          <ul className="flex flex-wrap gap-6">
            {state.dashboards.map((d) => (
              <li key={d.slug}>
                <a href={`${HOME}/${d.slug}`} className="grid w-36 justify-items-center gap-1 rounded p-3 text-center hover:bg-gray-100 focus-visible:bg-gray-100">
                  <FolderIcon />
                  <span className="mt-1">{d.title}</span>
                  <span className="text-sm text-gray-600">{d.count} saved</span>
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </Window>
  );
};

export default InstaApp;
