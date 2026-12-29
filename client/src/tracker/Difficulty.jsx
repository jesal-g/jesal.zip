import { Tag } from "../ui/Tag";

const LEVEL = { E: ["Easy", "green"], M: ["Medium", "yellow"], H: ["Hard", "red"] };

// level: "E", "M", "H", or nothing when it isn't known
const Difficulty = ({ level }) => (LEVEL[level] ? <Tag color={LEVEL[level][1]}>{LEVEL[level][0]}</Tag> : null);

export default Difficulty;
