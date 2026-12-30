// Calls to the /api functions. Errors carry the server's message and HTTP status.

let refused = () => {};
export const whenRefused = (fn) => (refused = fn); // session.js: asks you to sign in

// quiet: home asks by itself, so being refused shouldn't bring up the sign-in
export async function call(path, { quiet, ...options } = {}) {
  const res = await fetch(path, {
    credentials: "same-origin",
    keepalive: options.method === "DELETE", // it still arrives when the page closes (desktop/notify.js)
    headers: options.body ? { "Content-Type": "application/json" } : undefined,
    ...options,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    if (res.status === 401 && path !== "/api/login" && !quiet) refused(); // there it means the code was wrong
    throw err;
  }
  return data;
}

export const getSession = () => call("/api/session");
export const login = (code) => call("/api/login", { method: "POST", body: { code } });
export const logout = () => call("/api/logout", { method: "POST" });
export const getProblems = (options) => call("/api/problems", options); // {problems, warning?}
export const saveRecords = (records) => call("/api/problems", { method: "PUT", body: { records } });
export const deleteProblem = (id) => call(`/api/problems?id=${encodeURIComponent(id)}`, { method: "DELETE" });
export const getInbox = (force = false) => call(`/api/inbox${force ? "?sync=force" : ""}`);
export const addPast = (slugs) => call("/api/inbox", { method: "POST", body: { slugs } });
export const dismissInbox = (id) => call(`/api/inbox?id=${encodeURIComponent(id)}`, { method: "DELETE" });
export const getPatterns = (options) => call("/api/patterns", options).then((d) => d.custom || {});
export const setPattern = (id, site, pattern) => call("/api/patterns", { method: "PUT", body: { id, site, pattern } });
export const resetPattern = (id) => call(`/api/patterns?id=${encodeURIComponent(id)}`, { method: "DELETE" });
export const getSettings = (options) => call("/api/settings", options);
export const setBreak = (brk) => call("/api/settings", { method: "PUT", body: { break: brk } });
export const runCode = (lang, source) => call("/api/run", { method: "POST", body: { lang, source } });
