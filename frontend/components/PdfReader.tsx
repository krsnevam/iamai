"use client";

/**
 * Reads a PDF inside the app with pdf.js. The browser fetches the file straight from its host (arXiv allows this),
 * so nothing passes through our server. Pages are drawn only when they scroll near the screen, and their text
 * can be selected and copied.
 */
import { useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";

type Pdfjs = typeof import("pdfjs-dist");
type Loaded = { pdfjs: Pdfjs; doc: PDFDocumentProxy; width: number };

const ZOOMS = [0.75, 1, 1.25, 1.5, 2];

export function PdfReader({ url, fallback }: { url: string; fallback: string }) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);
  const [progress, setProgress] = useState(0);
  const [zoom, setZoom] = useState(1);
  const box = useRef<HTMLDivElement>(null);
  const [boxWidth, setBoxWidth] = useState(0);

  useEffect(() => {
    let live = true;
    let task: { destroy: () => Promise<void> } | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
        const t = pdfjs.getDocument({ url });
        task = t;
        t.onProgress = ({ loaded: l, total }: { loaded: number; total: number }) => live && total && setProgress(Math.min(1, l / total));
        const doc = await t.promise;
        const first = await doc.getPage(1);
        if (live) setLoaded({ pdfjs, doc, width: first.getViewport({ scale: 1 }).width });
      } catch {
        if (live) setFailed(true);
      }
    })();
    return () => {
      live = false;
      task?.destroy();
    };
  }, [url]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setBoxWidth(Math.floor(e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const scale = loaded && boxWidth ? (Math.min(boxWidth, 900) / loaded.width) * zoom : 0;
  const zi = ZOOMS.indexOf(zoom);

  return (
    <section className="pdf stack tight" aria-label="The paper">
      <div className="pdf-bar row between">
        <span className="small muted">{loaded ? `${loaded.doc.numPages} page${loaded.doc.numPages === 1 ? "" : "s"}` : failed ? "" : "Opening the paper…"}</span>
        {loaded && (
          <span className="row" style={{ gap: 4 }}>
            <button className="btn quiet sm" onClick={() => setZoom(ZOOMS[zi - 1])} disabled={zi <= 0} aria-label="Zoom out">−</button>
            <span className="small num" aria-live="polite" style={{ minWidth: 44, textAlign: "center" }}>{Math.round(zoom * 100)}%</span>
            <button className="btn quiet sm" onClick={() => setZoom(ZOOMS[zi + 1])} disabled={zi >= ZOOMS.length - 1} aria-label="Zoom in">+</button>
          </span>
        )}
      </div>
      <div ref={box} className="pdf-pages">
        {failed && (
          <div className="empty">
            <h2>The paper wouldn&apos;t open here</h2>
            <p>arXiv may be busy, or your connection dropped. You can still read it on arXiv.</p>
            <a className="btn secondary" href={fallback} target="_blank" rel="noreferrer">Read it on arXiv</a>
          </div>
        )}
        {!loaded && !failed && (
          <div className="pdf-loading" role="status">
            <div className="bar" aria-hidden="true"><i style={{ width: `${Math.max(4, progress * 100)}%` }} /></div>
            <span className="small muted">Fetching the PDF from arXiv{progress ? `: ${Math.round(progress * 100)}%` : "…"}</span>
          </div>
        )}
        {loaded && scale > 0 && Array.from({ length: loaded.doc.numPages }, (_, i) => (
          <PdfPage key={i} n={i + 1} of={loaded.doc.numPages} loaded={loaded} scale={scale} />
        ))}
      </div>
    </section>
  );
}

function PdfPage({ n, of, loaded, scale }: { n: number; of: number; loaded: Loaded; scale: number }) {
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(n <= 2);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);

  // Only draw pages close to the screen: a long paper would otherwise draw every page up front.
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: "1200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    let live = true;
    loaded.doc.getPage(n).then((page) => {
      if (!live) return;
      const vp = page.getViewport({ scale });
      setSize({ w: vp.width, h: vp.height });
    });
    return () => { live = false; };
  }, [loaded, n, scale]);

  useEffect(() => {
    if (!near || !size) return;
    let cancelled = false;
    let task: { cancel: () => void } | null = null;
    let layer: { cancel: () => void } | null = null;
    loaded.doc.getPage(n).then(async (page) => {
      const c = canvas.current, t = text.current;
      if (cancelled || !c || !t) return;
      const vp = page.getViewport({ scale });
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      c.width = Math.floor(vp.width * dpr);
      c.height = Math.floor(vp.height * dpr);
      const render = page.render({ canvas: c, viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : undefined });
      task = render;
      try {
        await render.promise;
      } catch {
        return; // cancelled by a zoom change
      }
      if (cancelled) return;
      t.replaceChildren();
      const tl = new loaded.pdfjs.TextLayer({ textContentSource: page.streamTextContent(), container: t, viewport: vp });
      layer = tl;
      await tl.render().catch(() => {});
    });
    return () => {
      cancelled = true;
      task?.cancel();
      layer?.cancel();
    };
  }, [near, size, loaded, n, scale]);

  return (
    <div ref={wrap} className="pdf-page" aria-label={`Page ${n} of ${of}`} role="region"
         style={{ width: size?.w ?? "100%", height: size?.h ?? 600, ["--scale-factor" as string]: scale, ["--total-scale-factor" as string]: scale }}>
      <canvas ref={canvas} style={{ width: "100%", height: "100%" }} aria-hidden="true" />
      <div ref={text} className="textLayer" />
      <span className="pdf-num tiny muted">{n} / {of}</span>
    </div>
  );
}
