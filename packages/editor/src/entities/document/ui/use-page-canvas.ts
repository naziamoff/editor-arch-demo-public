import { useEffect, type RefObject } from "react";
import type { PageId } from "@editor/document/model/primitive";
import { useReportError } from "@/shared/error-reporting/ErrorReportingProvider";
import { usePagePaintTracker, useRenderPage } from "./RendererProvider";
import { useDocumentSession } from "./DocumentSessionProvider";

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
  const reportError = useReportError();
  const session = useDocumentSession();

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
        paintTracker.markPainted(pageId, contentRevision);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;

        const pageIndex = session.getSnapshot().pageIdList.indexOf(pageId);

        reportError({ code: "page.render-failed", cause: error, context: { pageIndex, scale } });
        // Release anyone waiting on this revision: the canvas will not get any closer to it.
        paintTracker.markPainted(pageId, contentRevision);
      },
    );

    return () => controller.abort();
  }, [renderPage, paintTracker, reportError, session, pageId, canvasRef, scale, contentRevision]);
}
