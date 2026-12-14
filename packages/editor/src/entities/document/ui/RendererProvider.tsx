import { createContext, useContext, useState, type ReactNode } from "react";
import type { PageId } from "@editor/document/model/primitive";
import { createPagePaintTracker, type PagePaintTracker } from "../model/page-paint-tracker";

export interface RenderPageOptions {
  scale: number;
  devicePixelRatio: number;
  signal?: AbortSignal;
}

/** Draws a page; a failure is reported by whoever provides it (the sdk) and still rejects. */
export type RenderPage = (pageId: PageId, canvas: HTMLCanvasElement, options: RenderPageOptions) => Promise<void>;

interface Renderer {
  renderPage: RenderPage;
  paintTracker: PagePaintTracker;
}

const RendererContext = createContext<Renderer | null>(null);

interface RendererProviderProps {
  renderPage: RenderPage;
  children: ReactNode;
}

export function RendererProvider({ renderPage, children }: RendererProviderProps) {
  const [paintTracker] = useState(createPagePaintTracker);

  return <RendererContext.Provider value={{ renderPage, paintTracker }}>{children}</RendererContext.Provider>;
}

function useRenderer(): Renderer {
  const renderer = useContext(RendererContext);

  if (renderer === null) {
    throw new Error("RendererProvider is missing");
  }

  return renderer;
}

export function useRenderPage(): RenderPage {
  return useRenderer().renderPage;
}

export function usePagePaintTracker(): PagePaintTracker {
  return useRenderer().paintTracker;
}
