import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react-swc";

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      // Each HTML file is its own page: /, /tracker and /tracker/drill
      input: {
        main: fileURLToPath(new URL("index.html", import.meta.url)),
        tracker: fileURLToPath(new URL("tracker/index.html", import.meta.url)),
        drill: fileURLToPath(new URL("tracker/drill/index.html", import.meta.url)),
      },
    },
  },
});
