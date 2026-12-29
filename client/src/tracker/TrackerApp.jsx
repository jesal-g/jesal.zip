import { useRef } from "react";
import Window from "../desktop/Window";
import { useCommand } from "../desktop/menu";
import { navigate } from "../desktop/router";
import Button from "../ui/Button";
import Message from "../ui/Message";
import { Panes, SideButton } from "../ui/Panes";
import SectionView from "./SectionView";
import SettingsPane from "./SettingsPane";
import { DRILLS } from "./drills";
import { describe } from "./catalog";
import { onLeetHost } from "./host";
import { LOG, SECTIONS, addressOf, countOf, sectionOf } from "./sections";
import { useTracker } from "./useTracker";

// What's open is after the # in the address, like the recipes
const openIn = (hash) => {
  try {
    return decodeURIComponent(hash.slice(1));
  } catch {
    return "";
  }
};

// The tracker: one window, with a section for each thing it does.
// url: the address this window is on
const TrackerApp = ({ url }) => {
  const t = useTracker();
  const { pathname, hash } = new URL(url, window.location.href);
  const section = sectionOf(pathname);
  const open = openIn(hash);

  const logInput = useRef(null);
  const log = () => {
    navigate(`${addressOf("today")}#${LOG}`);
    setTimeout(() => logInput.current?.focus(), 50); // once it's on screen
  };
  useCommand("tracker", "log", t.loaded ? log : null);
  useCommand("tracker", "neetcode", t.loaded ? t.checkNeetCode : null);

  const counts = t.loaded ? countOf(t) : {};
  const names = SECTIONS.map(({ id, label }) => <SideButton key={id} href={addressOf(id)} active={section === id} label={label} count={counts[id]} />);
  const at = `${section} ${t.loaded} ${t.patterns.loading}`; // the numbers make the names wider when they arrive
  const settings = { href: addressOf("settings"), active: section === "settings", label: "Settings" };

  // Only something you opened is part of where you are
  const known = open && open !== LOG && t.loaded ? nameOf(t, open.replace(/^new:/, ""), section) : "";
  const label = section === "items" ? "all items" : section;
  const path = [
    { label: "jesal.zip", href: onLeetHost() ? "https://jesal.zip/" : "/" },
    { label: "tracker", href: addressOf("today") },
    { label, href: known || open === LOG ? addressOf(section) : undefined },
    ...(open === LOG ? [{ label: "log an attempt", long: true }] : known ? [{ label: known, long: true }] : []),
  ];
  const status = () => {
    const tried = (list) => list.filter((p) => t.problems[p.id]).length;
    if (section === "drills") return `${tried(DRILLS)} of ${DRILLS.length} tried`;
    if (section === "patterns") return t.patterns.loading ? "" : `${tried(t.patterns.entries)} of ${t.patterns.entries.length} attempted`;
    return `${t.all.length} tracked, ${t.numbers.mastered} mastered`;
  };

  return (
    <Window id="tracker" title={`tracker/${label.replace(" ", "-")}`} tab={`${section === "today" ? "tracker" : label} · jesal.zip`} path={path} status={t.loaded ? status() : ""}>
      <div className="flex h-full flex-col">
        {(t.loadError || t.catalogFailed || (t.loaded && t.legacyCount > 0)) && (
          <div className="grid shrink-0 gap-2 border-b border-gray-200 p-3">
            {t.loadError && <Message tone="bad">{t.loadError}</Message>}
            {t.catalogFailed && <Message tone="bad">Couldn&apos;t load problem details. Reload the page to try again.</Message>}
            {t.loaded && t.legacyCount > 0 && (
              <Message>
                <span className="min-w-0 flex-1">
                  {t.legacyCount} problem{t.legacyCount > 1 ? "s are" : " is"} saved in this browser from before the database.
                </span>
                <Button onClick={t.uploadLegacy}>Upload to database</Button>
              </Message>
            )}
          </div>
        )}
        <div className="min-h-0 flex-1">
          {t.loaded && section !== "settings" ? (
            <SectionView key={section} t={t} section={section} names={names} at={at} settings={settings} open={open} logInput={logInput} />
          ) : (
            <Panes at={at} whole sideLabel="Sections" label={label}
              side={<>{names}<div className="shrink-0 @lg/window:mt-auto"><SideButton {...settings} /></div></>}
              list={t.loaded ? <SettingsPane t={t} /> : !t.loadError && <p role="status" className="p-6">Loading…</p>} />
          )}
        </div>
      </div>

      <div
        role="status"
        aria-live="polite"
        className={`fixed bottom-24 left-1/2 max-w-[calc(100%-2rem)] -translate-x-1/2 rounded-lg bg-gray-800 px-4 py-2 text-sm text-white shadow-lg transition-opacity ${t.toast ? "opacity-100" : "pointer-events-none opacity-0"}`}
      >
        {t.toast}
      </div>
    </Window>
  );
};

// The name of what's open, for the path. "" when there's nothing by that id
function nameOf(t, id, section) {
  const entry = t.inbox.find((e) => e.id === id);
  if (entry) return describe(t.catalog, { id: entry.slug, site: entry.site || "neetcode" }).title;
  const p = t.all.find((x) => x.id === id) || (section === "drills" ? DRILLS : section === "patterns" ? t.patterns.entries : []).find((x) => x.id === id);
  return p?.title || "";
}

export default TrackerApp;
