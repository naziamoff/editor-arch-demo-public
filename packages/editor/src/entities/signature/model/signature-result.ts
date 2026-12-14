import type { SignatureDrawing } from "@editor/document/model/primitive";

/** Where a signature came from in the dialog: drawn by hand, typed in a handwriting style, or an uploaded picture. */
export type SignatureSource = "draw" | "type" | "upload";

export interface SignatureResult {
  drawing: SignatureDrawing;
  source: SignatureSource;
}
