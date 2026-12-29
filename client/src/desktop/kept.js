import { useState } from "react";

// useState for something you type, also kept in this browser, so closing a window halfway through
// doesn't lose it. Setting it to "" or null forgets it.
const PREFIX = "jesal.zip/typing/";

export function useKept(key, start = "") {
  const [value, setValue] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(PREFIX + key)) ?? start;
    } catch {
      return start;
    }
  });
  const set = (next) => {
    setValue(next);
    try {
      if (next === null || next === "") localStorage.removeItem(PREFIX + key);
      else localStorage.setItem(PREFIX + key, JSON.stringify(next));
    } catch {
      // Private browsing: it lasts as long as the window is open
    }
  };
  return [value, set];
}
