import { useEffect, type RefObject } from "react";
import type { PageId } from "@editor/document/model/primitive";
import { usePagePaintTracker, useRenderPage } from "./RendererProvider";

/** Copies a finished render onto the visible canvas in one synchronous step, so no blank frame is ever shown. */
function presentBuffer(canvas: HTMLCanvasElement, buffer: HTMLCanvasElement): void {
  const context = canvas.getContext("2d");

  if (context === null) return;

  if (canvas.width !== buffer.width || canvas.height !== buffer.height) {
    canvas.width = buffer.width;
    canvas.height = buffer.height;
  } else {
    context.clearRect(0, 0, canvas.width, canvas.height);
  }

  canvas.style.width = buffer.style.width;
  canvas.style.height = buffer.style.height;
  context.drawImage(buffer, 0, 0);
}

/**
 * Keeps a page canvas in sync with the page's content revision: renders off-screen, swaps the result in,
 * cancels renders that a newer one supersedes, and reports each painted revision to the paint tracker.
 */
export function usePageCanvas(
  pageId: PageId,
  canvasRef: RefObject<HTMLCanvasElement | null>,
  scale: number,
  contentRevision: number,
): void {
  const renderPage = useRenderPage();
  const paintTracker = usePagePaintTracker();

  useEffect(() => {
    const canvas = canvasRef.current;

    if (canvas === null) return;

    const controller = new AbortController();
    const buffer = document.createElement("canvas");
    const options = { scale, devicePixelRatio: window.devicePixelRatio || 1, signal: controller.signal };

    renderPage(pageId, buffer, options).then(
      () => {
        if (controller.signal.aborted) return;

        presentBuffer(canvas, buffer);
        // On the element too, so a browser test can wait for the page to be painted.
        canvas.dataset.paintedRevision = String(contentRevision);
        paintTracker.markPainted(pageId, contentRevision);
      },
      () => {
        if (controller.signal.aborted) return;

        // `renderPage` has reported the failure. Release anyone waiting on this revision: the canvas will not get
        // any closer to it.
        paintTracker.markPainted(pageId, contentRevision);
      },
    );

    return () => controller.abort();
  }, [renderPage, paintTracker, pageId, canvasRef, scale, contentRevision]);
}
