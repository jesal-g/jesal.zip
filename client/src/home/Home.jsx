import { useState } from "react";
import { motion } from "framer-motion";
import { appFor } from "../desktop/apps";
import { useDesktopSize } from "../desktop/layout";
import { useWindows } from "../desktop/windows";
import BouncingZip from "./BouncingZip";
import ImageWindow from "./ImageWindow";
import ProjectsWindow from "./ProjectsWindow";
import ReadMeWindow from "./ReadMeWindow";
import UncompressWindow from "./UncompressWindow";

// "zipped" -> "opening" -> "open". Kept outside the component so it's still open when you come back,
// and open from the start if you landed on another page first.
let zip = appFor(window.location.pathname) === "home" ? "zipped" : "open";
let visited = false;

// The files on the desktop. here: home is the page you're on; otherwise an app is in front of it.
const Home = ({ here }) => {
  const [state, setState] = useState(zip);
  const [wasOpen] = useState(zip === "open"); // only fade in when you've just unzipped it
  const { phone } = useDesktopSize();
  const windows = useWindows();
  if (here) visited = true;
  // Nothing to draw behind an app that covers it, until you've been home or moved a window
  if (!visited && !Object.values(windows).some((w) => w.box)) return null;

  const go = (next) => {
    zip = next;
    setState(next);
  };
  const unzip = () => {
    go("opening");
    setTimeout(() => go("open"), 3000);
  };

  if (state !== "open") {
    return here ? (
      <div className="absolute inset-0 flex items-center justify-center">
        {state === "zipped" ? <BouncingZip onClick={unzip} /> : <UncompressWindow />}
      </div>
    ) : null;
  }
  return (
    <motion.div
      initial={wasOpen ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 2 }}
      className={`absolute inset-0 ${phone ? "space-y-3 overflow-y-auto p-3" : ""}`}
    >
      <ReadMeWindow />
      <ImageWindow />
      <ProjectsWindow />
    </motion.div>
  );
};

export default Home;
