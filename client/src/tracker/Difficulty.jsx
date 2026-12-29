import { Tag } from "../ui/Tag";
import { LEVELS } from "./levels";

// level: "E", "M", "H", or nothing when it isn't known
const Difficulty = ({ level }) => (LEVELS[level] ? <Tag color={LEVELS[level][1]}>{LEVELS[level][0]}</Tag> : null);

export default Difficulty;
