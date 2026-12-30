import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";

// A section of the tracker is the tracker's page, jesal.zip/dashboards/<slug> is one page, and the old address of the
// dashboards goes there (vercel.json does the same on the site)
const addresses = {
  name: "addresses",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const old = /^\/insta-dashboards(?=[/?]|$)/;
      if (old.test(req.url)) return res.writeHead(307, { Location: req.url.replace(old, "/dashboards") }).end();
      if (/^\/tracker\/(?:drills|patterns|schedule|items|settings)\/?(?:\?.*)?$/.test(req.url)) req.url = "/tracker/index.html";
      if (/^\/music(?:\/(?:artists|albums|songs))?\/?(?:\?.*)?$/.test(req.url)) req.url = "/music/index.html";
      if (/^\/dashboards(?:\/[a-z0-9-]+(?:\/[\w-]+)?)?\/?(?:\?.*)?$/.test(req.url)) req.url = "/dashboards/index.html";
      return next();
    });
    // Anything that isn't a page gets the "file not found" window, like Vercel does with 404.html
    return () =>
      server.middlewares.use(async (req, res, next) => {
        const path = req.url.split("?")[0];
        if (path.endsWith(".html") || !/text\/html/.test(req.headers.accept || "")) return next();
        const page = readFileSync(fileURLToPath(new URL("404.html", import.meta.url)), "utf8");
        res.writeHead(404, { "Content-Type": "text/html" });
        return res.end(await server.transformIndexHtml("/404.html", page));
      });
  },
};

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), addresses],
  build: {
    rollupOptions: {
      // Each HTML file is its own page: /, /tracker, /tracker/drill, /dashboards, /music, and 404 for anything else
      input: {
        main: fileURLToPath(new URL("index.html", import.meta.url)),
        tracker: fileURLToPath(new URL("tracker/index.html", import.meta.url)),
        dashboards: fileURLToPath(new URL("dashboards/index.html", import.meta.url)),
        music: fileURLToPath(new URL("music/index.html", import.meta.url)),
        missing: fileURLToPath(new URL("404.html", import.meta.url)),
        drill: fileURLToPath(new URL("tracker/drill/index.html", import.meta.url)),
      },
    },
  },
});
