import { useState } from "react";

// The picture of a song, album or artist. When one doesn't load, the next is tried, and then there's none: its color shows.
// [src, onLost]. big: for a large space
export function useCover(item, big = false) {
  const [lost, setLost] = useState([]);
  const src = [item?.image, item?.other].map((url) => (big && url?.startsWith("/api/") ? `${url}&big=1` : url)).find((url) => url && !lost.includes(url));
  return [src, () => setLost((before) => [...before, src])];
}
