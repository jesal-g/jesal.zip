import { useCallback, useEffect, useRef, useState } from "react";

const AT_ONCE = 60; // how many the server gives out in one go
const MAKERS = 3;

export const needsPictures = (item) => Boolean(item.video && !item.video.pictures);

// The stills and clips for browsing by picture. Links are asked for as posts come into view. The first time, the
// server makes the pictures from the saved videos, a few at a time, starting with what's on screen.
//   on: the picture view is open. onMade(id, video): a post got its pictures
export function usePictures({ slug, items, on, api, onMade }) {
  const [links, setLinks] = useState({}); // id -> { still, clip }
  const [making, setMaking] = useState(null); // { done, total, stuck? }
  const asked = useRef(new Set());
  const wanted = useRef(new Set());
  const visible = useRef(new Set());
  const timer = useRef(0);
  const latest = useRef();
  latest.current = { items, onMade };

  const load = useCallback(async () => {
    timer.current = 0;
    const ids = [...wanted.current].slice(0, AT_ONCE);
    ids.forEach((id) => wanted.current.delete(id));
    if (!ids.length) return;
    if (wanted.current.size) timer.current = setTimeout(load);
    try {
      const got = await api.getPictures(slug, ids);
      setLinks((now) => ({ ...now, ...got }));
    } catch {
      ids.forEach((id) => asked.current.delete(id)); // asked for again when it's next in view
    }
  }, [api, slug]);

  // again: the link stopped working, because the page was open for a day
  const want = useCallback((id, again) => {
    if (asked.current.has(id) && !again) return;
    asked.current.add(id);
    wanted.current.add(id);
    timer.current ||= setTimeout(load, 50); // so a screen full is one request
  }, [load]);

  const see = useCallback((id, inView) => (inView ? visible.current.add(id) : visible.current.delete(id)), []);

  useEffect(() => () => clearTimeout(timer.current), []);

  useEffect(() => {
    if (!on) return;
    const queue = latest.current.items.filter(needsPictures).map((it) => it.id);
    const total = queue.length;
    if (!total) return;
    let stopped = false;
    let done = 0;
    let failures = 0; // in a row
    setMaking({ done, total });
    const maker = async () => {
      while (!stopped && queue.length && failures < 5) {
        const at = Math.max(0, queue.findIndex((id) => visible.current.has(id)));
        const [id] = queue.splice(at, 1);
        try {
          const video = await api.makePictures(slug, id);
          failures = 0;
          if (!stopped) latest.current.onMade(id, video);
        } catch {
          failures++;
        }
        done++;
        if (!stopped) setMaking({ done, total });
      }
    };
    Promise.all(Array.from({ length: MAKERS }, maker)).then(() => {
      if (!stopped) setMaking(failures >= 5 ? { done, total, stuck: true } : null);
    });
    return () => {
      stopped = true;
      setMaking(null);
    };
  }, [on, api, slug]);

  return { links, want, see, making };
}
