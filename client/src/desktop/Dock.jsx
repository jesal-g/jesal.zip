import { useState } from "react";
import { useBadges } from "../home/news";
import { dot } from "../ui/colors";
import { appFor } from "./apps";
import { ITEMS, addressOf, openFile } from "./items";
import { getReady } from "./load";
import { PHONE_DOCK, useDesktopSize } from "./layout";
import { useUrl } from "./router";
import { useSession } from "./session";
import { useFront, useHomeSeen, useWindows } from "./windows";

const Icon = ({ src, size }) => <img src={src} alt="" width={size} height={size} draggable="false" className="block [image-rendering:pixelated] group-active:brightness-75" />;

// The number on an icon's corner. What it means is in the icon's label
const Badge = ({ badge, small }) =>
  badge && (
    <span aria-hidden="true" className={`absolute rounded-full px-[5px] text-center text-xs font-bold tabular-nums text-white ${small ? "-right-[7px] -top-1 h-[19px] min-w-[19px] !leading-[1.1875rem]" : "-right-[5px] -top-[5px] h-5 min-w-5 !leading-5"}`} style={{ background: dot("red") }}>
      {badge.count > 99 ? "99+" : badge.count}
    </span>
  );

// One icon that opens its thing: a link for an app, so it can be opened in a new tab too, or a button for a file
const Opener = ({ item, windows, children, ...rest }) =>
  item.start ? (
    <a href={addressOf(item, windows)} onPointerEnter={() => getReady(item)} {...rest}>{children}</a>
  ) : (
    <button type="button" onClick={() => openFile(item.id)} {...rest}>{children}</button>
  );

// "open" on screen, "away" in the dock with what it was doing, or "" when it's closed
function useStates() {
  const windows = useWindows();
  const seen = useHomeSeen();
  return (item) => {
    const open = item.windows.filter((id) => windows[id].open);
    if (!open.length || (!item.start && !seen)) return "";
    return open.some((id) => !windows[id].min) ? "open" : "away";
  };
}

// The same dock on every page. A full dot is on screen, a ring is put away.
export const Dock = () => {
  const { phone } = useDesktopSize();
  const windows = useWindows();
  const { signedIn, lapsed } = useSession();
  const stateOf = useStates();
  const front = useFront();
  const here = appFor(new URL(useUrl(), window.location.href).pathname);
  const badges = useBadges();
  const [peek, setPeek] = useState(false); // the pointer is at the bottom edge while a window is expanded
  const items = ITEMS.filter((item) => signedIn || lapsed || !item.secret);
  const hidden = !phone && Boolean(front && windows[front].max) && !peek;

  const icons = items.map((item, i) => {
    // On a phone the files aren't behind an app, they're on another screen
    const state = phone && !item.start && here !== "home" ? "" : stateOf(item);
    const words = state && `, ${state === "open" ? "open" : "minimized"}`;
    return (
      <div key={item.id} className="flex">
        {!phone && item.start && !items[i - 1]?.start && <div className="mb-2 ml-0.5 mr-4 mt-1 w-px bg-gray-900/20" aria-hidden="true" />}
        <Opener item={item} windows={windows} data-dock={item.id} aria-label={`${item.name}${words}${badges[item.id] ? `, ${badges[item.id].says}` : ""}`} aria-current={item.windows.includes(front) || undefined}
          className="group relative flex flex-col items-center gap-1 rounded focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
          {!phone && (
            <span aria-hidden="true" className="pointer-events-none absolute -top-10 hidden whitespace-nowrap rounded bg-white px-2 py-0.5 text-small shadow group-hover:block group-focus-visible:block">{item.name}</span>
          )}
          <span className="relative block">
            <Icon src={item.icon} size={phone ? 38 : 44} />
            <Badge badge={badges[item.id]} small={phone} />
          </span>
          <span aria-hidden="true" className={`h-[5px] w-[5px] rounded-full ${state === "open" ? "bg-gray-800" : state === "away" ? "border border-gray-800" : ""}`} />
        </Opener>
      </div>
    );
  });

  if (phone) {
    return (
      <nav aria-label="Dock" className="absolute inset-x-0 bottom-0 z-10 border-t border-gray-200 bg-white font-mono text-gray-900" style={{ height: PHONE_DOCK }}>
        <div className="flex h-[61px] items-center justify-between px-[22px] pb-1 pt-[7px]">{icons}</div>
      </nav>
    );
  }
  return (
    <>
      {hidden && <div className="absolute inset-x-0 bottom-0 z-10 h-1.5" onPointerEnter={() => setPeek(true)} />}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 flex justify-center">
        <nav aria-label="Dock" onPointerLeave={() => setPeek(false)}
          className={`pointer-events-auto pb-2 transition-transform duration-200 focus-within:translate-y-0 motion-reduce:transition-none ${hidden ? "translate-y-full" : ""}`}>
          <div className="flex gap-3.5 rounded-xl border border-white/90 bg-white/70 px-3.5 ring-1 ring-gray-900/20 backdrop-blur-lg backdrop-saturate-150 [@media(prefers-reduced-transparency:reduce)]:bg-white [@media(prefers-reduced-transparency:reduce)]:backdrop-filter-none pb-1 pt-[7px] font-mono text-gray-900 shadow-lg">{icons}</div>
        </nav>
      </div>
    </>
  );
};

// The same things as icons on the desktop, down the right side
export const DesktopIcons = () => {
  const windows = useWindows();
  const { signedIn, lapsed } = useSession();
  const badges = useBadges();
  return (
    <nav aria-label="Desktop" className="absolute right-3.5 top-[calc(1.75rem+22px)] flex w-[108px] flex-col gap-5 font-mono text-gray-900">
      {ITEMS.filter((item) => signedIn || lapsed || !item.secret).map((item) => (
        <Opener key={item.id} item={item} windows={windows} aria-label={badges[item.id] ? `${item.name}, ${badges[item.id].says}` : undefined} className="group flex flex-col items-center gap-1.5 focus:outline-none">
          <span className="relative block">
            <Icon src={item.icon} size={60} />
            <Badge badge={badges[item.id]} />
          </span>
          <span className="rounded bg-white/85 px-[7px] py-px text-small leading-[1.125rem] group-hover:bg-blue-600 group-hover:text-white group-active:bg-blue-700 group-active:text-white group-focus-visible:bg-blue-600 group-focus-visible:text-white">{item.name}</span>
        </Opener>
      ))}
    </nav>
  );
};
