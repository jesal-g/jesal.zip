import { setUnzipped } from "../home/zip";
import { APP_WINDOWS } from "./apps";
import { navigate } from "./router";
import { openWindow } from "./windows";
import folder from "./icons/folder.png";
import music from "./icons/music.png";
import photo from "./icons/photo.png";
import readme from "./icons/readme.png";
import resume from "./icons/resume.png";
import tracker from "./icons/tracker.png";

// What's in the dock and on the desktop.
//   windows  the windows it stands for. The tracker's icon is for the tracker and a drill
//   start    apps: where it opens the first time. After that it comes back to where you were
//   secret   only there once you're signed in
export const ITEMS = [
  { id: "readme", name: "README.md", icon: readme, windows: ["readme"] },
  { id: "photo", name: "me.jpg", icon: photo, windows: ["photo"] },
  { id: "resume", name: "resume.pdf", icon: resume, windows: ["resume"] },
  { id: "tracker", name: "Tracker", icon: tracker, windows: ["tracker", "drill"], start: "/tracker", secret: true },
  { id: "dashboards", name: "Dashboards", icon: folder, windows: ["dashboards"], start: "/dashboards/recipes" },
  { id: "music", name: "Music", icon: music, windows: ["music"], start: "/music" },
];
export const itemOf = (windowId) => ITEMS.find((item) => item.windows.includes(windowId));

// An app's address: whichever of its windows was in front last, as you left it
export function addressOf(item, windows) {
  const open = item.windows.filter((id) => APP_WINDOWS.includes(id) && windows[id].open).sort((a, b) => windows[b].z - windows[a].z);
  return windows[open[0]]?.url || item.start;
}

// The files are on home, so opening one goes there
export function openFile(id) {
  if (window.location.pathname !== "/") navigate("/");
  setUnzipped();
  openWindow(id);
  // Once it's on screen: on a phone the files are one after another, so go to it
  requestAnimationFrame(() => {
    const box = document.querySelector(`[data-window="${id}"]`);
    box?.scrollIntoView({ block: "nearest" });
    box?.focus({ preventScroll: true });
  });
}
