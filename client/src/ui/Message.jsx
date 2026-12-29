import { tint } from "./colors";

// A message that stays in the page. tone: "bad" when something is wrong, "note" for anything else
const Message = ({ tone = "note", children }) => (
  <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded px-3 py-2 font-sans text-gray-900" style={{ background: tint(tone === "bad" ? "red" : "blue") }}
    role={tone === "bad" ? "alert" : undefined}>
    {children}
  </div>
);

export default Message;
