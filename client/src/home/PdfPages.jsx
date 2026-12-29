import { useCallback, useEffect, useRef, useState } from "react";
import * as pdfjs from "pdfjs-dist/legacy/build/pdf.min.mjs";
import workerUrl from "pdfjs-dist/legacy/build/pdf.worker.min.mjs?url";
import Button from "../ui/Button";
import Message from "../ui/Message";
import "./pdf.css";

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
const WIDEST = 880; // px. Wider than this, a page is harder to read, so it's centered instead

// One page: the picture, the same words on top so you can select them, search them and hear them read, and its links
const Page = ({ doc, number, width }) => {
  const box = useRef(null);
  useEffect(() => {
    let gone = false;
    let drawing = null;
    (async () => {
      const page = await doc.getPage(number);
      const natural = page.getViewport({ scale: 1 });
      const viewport = page.getViewport({ scale: width / natural.width });
      const canvas = document.createElement("canvas");
      const sharp = Math.min(window.devicePixelRatio || 1, 3);
      canvas.width = Math.round(viewport.width * sharp);
      canvas.height = Math.round(viewport.height * sharp);
      canvas.setAttribute("aria-hidden", "true");
      if (gone) return;
      drawing = page.render({ canvasContext: canvas.getContext("2d"), viewport, transform: [sharp, 0, 0, sharp, 0, 0] });
      await drawing.promise;
      const words = document.createElement("div");
      words.className = "pdf-words";
      await new pdfjs.TextLayer({ textContentSource: page.streamTextContent(), container: words, viewport }).render();
      const links = (await page.getAnnotations()).filter((a) => a.subtype === "Link" && /^(https?|mailto|tel):/.test(a.url || ""));
      const anchors = links.map((a) => {
        const [x1, y1, x2, y2] = pdfjs.Util.normalizeRect(viewport.convertToViewportRectangle(a.rect));
        const link = document.createElement("a");
        link.href = a.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.setAttribute("aria-label", a.url.replace(/^(https?:\/\/(www\.)?|mailto:|tel:)/, "").replace(/\/$/, ""));
        Object.assign(link.style, { left: `${x1}px`, top: `${y1}px`, width: `${x2 - x1}px`, height: `${y2 - y1}px` });
        return link;
      });
      if (gone) return;
      box.current.style.setProperty("--scale-factor", viewport.scale);
      box.current.style.height = `${viewport.height}px`;
      box.current.replaceChildren(canvas, words, ...anchors);
    })().catch((e) => e?.name !== "RenderingCancelledException" && console.error(e));
    return () => {
      gone = true;
      drawing?.cancel();
    };
  }, [doc, number, width]);
  return <div ref={box} className="pdf-page" style={{ width }} />;
};

// Every page of a PDF, as wide as the window it's in
const PdfPages = ({ src, label }) => {
  const [doc, setDoc] = useState(null);
  const [failed, setFailed] = useState(false);
  const [width, setWidth] = useState(0);
  const box = useRef(null);

  const load = useCallback(() => {
    setFailed(false);
    const task = pdfjs.getDocument({ url: src });
    task.promise.then(setDoc, (e) => e?.name !== "AbortException" && setFailed(true));
    return () => task.destroy();
  }, [src]);
  useEffect(() => load(), [load]);

  // Drawn again a moment after the window stops changing size
  useEffect(() => {
    let timer = null;
    const measure = () => setWidth(Math.min(WIDEST, Math.floor(box.current.clientWidth)));
    measure();
    const watch = new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(measure, 120);
    });
    watch.observe(box.current);
    return () => {
      clearTimeout(timer);
      watch.disconnect();
    };
  }, []);

  return (
    <div ref={box} role="group" aria-label={label}>
      {failed && (
        <div className="p-4">
          <Message tone="bad">
            <span className="min-w-0 flex-1">The resume didn&apos;t load.</span>
            <Button look="second" onClick={load}>Try again</Button>
          </Message>
        </div>
      )}
      {!doc && !failed && <p role="status" className="p-5 text-sm">Loading…</p>}
      {doc && width > 0 && Array.from({ length: doc.numPages }, (_, i) => <Page key={i} doc={doc} number={i + 1} width={width} />)}
    </div>
  );
};

export default PdfPages;
