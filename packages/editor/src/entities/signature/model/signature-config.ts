import type { TextKeyOf } from "@/shared/i18n/text-dictionary";
import type { signatureTexts } from "../config/texts";

/** The inks offered in the dialog. */
export const SIGNATURE_COLOR_LIST: readonly { color: string; labelKey: TextKeyOf<typeof signatureTexts> }[] = [
  { color: "#15161b", labelKey: "signature.color.black" },
  { color: "#2f55d4", labelKey: "signature.color.blue" },
  { color: "#b42318", labelKey: "signature.color.red" },
];

export const DEFAULT_SIGNATURE_COLOR = "#15161b";

/** Line width on the drawing pad, in its CSS pixels. */
export const PAD_STROKE_WIDTH = 2.6;

/**
 * Handwriting styles for a typed signature: system cursive faces, with the generic `cursive` last. The text is drawn
 * with the face the browser picks and traced from that raster, so the export is what the dialog showed.
 */
export const HANDWRITING_STYLE_LIST: readonly { id: string; fontFamily: string }[] = [
  { id: "script", fontFamily: '"Snell Roundhand", "Segoe Script", "Brush Script MT", cursive' },
  { id: "hand", fontFamily: '"Bradley Hand", "Segoe Print", "Comic Sans MS", cursive' },
  { id: "chancery", fontFamily: '"Apple Chancery", "Lucida Handwriting", "URW Chancery L", cursive' },
];

/** An upload may weigh this much at most. */
export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
export const UPLOAD_TYPE_LIST = ["image/png", "image/jpeg"];
/** A picture's longer side is brought down to this before it is traced. */
export const MAX_UPLOAD_SIDE = 1200;
