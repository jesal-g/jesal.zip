import { motion } from "framer-motion";
import TitleBar from "../desktop/TitleBar";
import Button from "../ui/Button";
import { UNZIP } from "./zip";

const UncompressWindow = ({ onCancel }) => {
  return (
    <motion.section
      aria-label="Archive Utility"
      className="site-window w-80 overflow-hidden rounded-lg bg-white font-mono shadow-lg sm:w-96"
      initial={{ scale: 0.9 }}
      animate={{ scale: 1 }}
      transition={{ duration: 0.15 }}
    >
      <TitleBar title="Archive Utility" close={onCancel} />
      <div className="p-4">
        <p>Expanding “jesal.zip”</p>
        <div className="w-full bg-gray-200 rounded-full h-2.5 mt-2">
          <motion.div
            className="bg-blue-600 h-2.5 rounded-full"
            initial={{ width: 0 }}
            animate={{ width: "100%" }}
            transition={{ duration: UNZIP, ease: "easeInOut" }}
          ></motion.div>
        </div>
        <Button look="second" className="mt-3" onClick={onCancel}>Cancel</Button>
      </div>
    </motion.section>
  );
};

export default UncompressWindow;
