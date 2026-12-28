import ReactDOM from "react-dom/client";
import { Analytics } from "@vercel/analytics/react";
import TrackerApp from "./TrackerApp.jsx";
import { goToTracker } from "./host";
import "../index.css";
import "../styles.css";

if (!goToTracker()) {
  ReactDOM.createRoot(document.getElementById("root")).render(
    <>
      <Analytics />
      <TrackerApp />
    </>
  );
}
