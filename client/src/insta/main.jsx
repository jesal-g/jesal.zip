import ReactDOM from "react-dom/client";
import { Analytics } from "@vercel/analytics/react";
import InstaApp from "./InstaApp.jsx";
import "../index.css";
import "../styles.css";

ReactDOM.createRoot(document.getElementById("root")).render(
  <>
    <Analytics />
    <InstaApp />
  </>
);
