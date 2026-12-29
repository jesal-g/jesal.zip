import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { PHONE_DOCK, PHONE_MENU, useDesktopSize } from "../desktop/layout";
import { useCalm } from "../desktop/motion";
import { useCommand } from "../desktop/menu";
import { DesktopIcons } from "../desktop/Dock";
import { openFile } from "../desktop/items";
import { useHomeSeen, useWindows } from "../desktop/windows";
import BouncingZip from "./BouncingZip";
import Cards from "./Cards";
import ImageWindow from "./ImageWindow";
import ReadMeWindow from "./ReadMeWindow";
import ResumeWindow from "./ResumeWindow";
import UncompressWindow from "./UncompressWindow";
import { FADE, UNZIP, isUnzipped, setUnzipped } from "./zip";

// The files on the desktop. here: home is the page you're on; otherwise an app is in front of it.
const Home = ({ here }) => {
  const [state, setState] = useState(isUnzipped() ? "open" : "zipped"); // "zipped" -> "opening" -> "open"
  const [wasOpen] = useState(state === "open"); // only fade in when you've just unzipped it
  const timer = useRef(null);
  const still = useCalm();
  const { phone } = useDesktopSize();
  const windows = useWindows();
  const seen = useHomeSeen();

  const open = () => {
    setUnzipped();
    setState("open");
  };
  const unzip = () => {
    if (still) return open();
    setState("opening");
    timer.current = setTimeout(open, UNZIP * 1000);
  };
  const cancel = () => {
    clearTimeout(timer.current);
    setState("zipped");
  };
  // Going to another page counts as opening it, so coming home goes straight to the desktop
  useEffect(() => {
    if (!here) open();
  }, [here]);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      setUnzipped(); // on a phone, home goes away while an app is open
    },
    []
  );

  useCommand("home", "resume", state === "open" ? () => openFile("resume") : null);
  // Nothing to draw behind an app that covers it, until you've been home or moved a window
  if (!seen && !Object.values(windows).some((w) => w.box)) return null;

  if (state !== "open") {
    return here ? (
      <div className="absolute inset-0 flex items-center justify-center">
        {state === "zipped" ? <BouncingZip onClick={unzip} /> : <UncompressWindow onCancel={cancel} />}
      </div>
    ) : null;
  }
  return (
    <motion.div
      initial={wasOpen || still ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: FADE }}
      className={`absolute inset-0 ${phone ? "space-y-3 overflow-y-auto p-3" : ""}`}
      style={phone ? { top: PHONE_MENU, bottom: PHONE_DOCK } : undefined}
    >
      <ReadMeWindow />
      {phone && <ResumeWindow />}
      <ImageWindow />
      {!phone && <ResumeWindow />}
      <Cards />
      {!phone && <DesktopIcons />}
    </motion.div>
  );
};

export default Home;
