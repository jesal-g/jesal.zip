import { loadLegacy } from "./storage";

// leet.jesal.zip serves the same build as jesal.zip and only points to jesal.zip/tracker.
// It stays put in one case: this browser still holds problems from before the database.
// Browser storage belongs to the address it was saved on, so they can only be uploaded from here.
export const onLeetHost = () => window.location.hostname.startsWith("leet.");

export function goToTracker() {
  if (!onLeetHost() || Object.keys(loadLegacy()).length > 0) return false;
  window.location.replace(`https://${window.location.hostname.replace(/^leet\./, "")}/tracker`);
  return true;
}
