import ReactDOM from "react-dom/client";
import { Analytics } from "@vercel/analytics/react";
import { goToTracker } from "../tracker/host";
import Desktop from "./Desktop.jsx";
import "../index.css";
import "../styles.css";

// Every address loads this. leet.jesal.zip points to jesal.zip/tracker (see tracker/host.js for the one exception)
if (!goToTracker()) {
  ReactDOM.createRoot(document.getElementById("root")).render(
    <>
      <Analytics />
      <Desktop />
    </>
  );
}
