// How hard a problem is, in words and in its color. The same color is on its row, its header and its tag.
export const LEVELS = { E: ["Easy", "green"], M: ["Medium", "yellow"], H: ["Hard", "red"] };
export const levelName = (p) => LEVELS[p.diff]?.[0] || "";
export const colorOf = (p) => (p.site === "drill" ? "blue" : LEVELS[p.diff]?.[1] || "gray");
