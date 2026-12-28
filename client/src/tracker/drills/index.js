// Every drill in client/drills/, picked up at build time. Adding a file there is enough.
import { byNumber, parseDrill } from "./parse";

const files = import.meta.glob(["../../../drills/cpp/*.cpp", "../../../drills/python/*.py"], {
  query: "?raw",
  import: "default",
  eager: true,
});

export const DRILLS = Object.entries(files)
  .map(([path, text]) => parseDrill(path, text))
  .sort(byNumber);

const byId = new Map(DRILLS.map((d) => [d.id, d]));
export const getDrill = (id) => byId.get(id) || null;
export const drillUrl = (id) => `/tracker/drill?id=${id}`;
