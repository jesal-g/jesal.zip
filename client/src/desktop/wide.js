import { useLayoutEffect, useState } from "react";

// Whether the window an element is in is wide enough to show its panes side by side (lg in tailwind.config.js)
const WIDE = 960;
export const inWideWindow = (element) => element.closest(".window-body").clientWidth >= WIDE;

// The same, kept up to date. Styles should use @lg/window: instead; this is for what a page does, not how it looks
export function useWideWindow(ref) {
  const [wide, setWide] = useState(false);
  useLayoutEffect(() => {
    const body = ref.current.closest(".window-body");
    const look = () => body.clientWidth && setWide(body.clientWidth >= WIDE); // 0 while it's put away
    look();
    const watch = new ResizeObserver(look);
    watch.observe(body);
    return () => watch.disconnect();
  }, [ref]);
  return wide;
}
