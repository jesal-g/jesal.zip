import { useEffect } from "react";
import folder from "./icons/folder.png";
import music from "./icons/music.png";
import tracker from "./icons/tracker.png";

// The small icon in the browser's tab. Each page starts with its own (the HTML files), and moving between apps
// doesn't load a page, so it's switched here.
const ICONS = { tracker, drill: tracker, dashboards: folder, music };

export function useTabIcon(app) {
  useEffect(() => {
    const link = document.querySelector('link[rel="icon"]');
    const icon = ICONS[app] || "/winrar_crop.png";
    if (link.getAttribute("href") !== icon) link.setAttribute("href", icon);
  }, [app]);
}
