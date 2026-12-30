import { itemOf } from "./items";

// What each app is made of, loaded the first time you go to it
export const LOAD = {
  tracker: () => import("../tracker/TrackerApp"),
  drill: () => import("../tracker/drill/DrillApp"),
  dashboards: () => import("../dashboards/DashboardsApp"),
  music: () => import("../music/MusicApp"),
};

// When the pointer reaches an app's icon it's probably next. If this fails, opening it tries again
export const getReady = (item) => item.start && LOAD[Object.keys(LOAD).find((id) => itemOf(id) === item)]().catch(() => {});
