import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";

// jesal.zip/insta-dashboards/<slug> is one page (vercel.json does this on the site)
const instaDashboards = {
  name: "insta-dashboards",
  configureServer(server) {
    server.middlewares.use((req, _res, next) => {
      if (/^\/insta-dashboards(?:\/[a-z0-9-]+)?\/?(?:\?.*)?$/.test(req.url)) req.url = "/insta-dashboards/index.html";
      next();
    });
  },
};

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), instaDashboards],
  build: {
    rollupOptions: {
      // Each HTML file is its own page: /, /tracker, /tracker/drill and /insta-dashboards
      input: {
        main: fileURLToPath(new URL("index.html", import.meta.url)),
        tracker: fileURLToPath(new URL("tracker/index.html", import.meta.url)),
        insta: fileURLToPath(new URL("insta-dashboards/index.html", import.meta.url)),
        drill: fileURLToPath(new URL("tracker/drill/index.html", import.meta.url)),
      },
    },
  },
});
