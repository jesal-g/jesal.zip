import { motion } from "framer-motion";
import winrarIcon from "../assets/winrar_crop.png";
import { useCalm } from "../desktop/motion";

// What a visit starts with. Press it to open the desktop.
const BouncingZip = ({ onClick }) => {
  const still = useCalm();
  return (
    <motion.button
      type="button"
      aria-label="Open jesal.zip"
      onClick={onClick}
      animate={still ? undefined : { y: [0, -10, 0] }}
      transition={{ repeat: Infinity, duration: 1.25 }}
      whileHover={still ? undefined : { scale: 1.1 }}
      whileTap={still ? undefined : { scale: 0.95 }}
      className="group grid justify-items-center gap-2 p-1 focus:outline-none"
    >
      <img src={winrarIcon} alt="" className="w-[92px]" />
      <span className="rounded-full border border-blue-600 px-2 font-mono text-gray-900 group-hover:bg-blue-600 group-hover:text-white group-focus-visible:bg-blue-600 group-focus-visible:text-white">
        jesal.zip
      </span>
    </motion.button>
  );
};

export default BouncingZip;
