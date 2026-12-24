import type { DateFormat } from "@editor/engine-contract/document-writer";
import type { ObjectId, PageId, PageTurn, Point } from "@editor/engine-contract/page";

/** Ids, points and bounds are shared with the engines, so they are defined in their contract. */
export type { ObjectBounds, ObjectId, PageId, PageTurn, Point } from "@editor/engine-contract/page";
export type { DateFormat } from "@editor/engine-contract/document-writer";

/** Where a mark's box lies on the page and how big it is, in page units: what a resize sets. */
export interface ObjectFrame {
  position: Point;
  width: number;
  height: number;
}

export interface PageInfo {
  id: PageId;
  /** The page's own box, unturned: what lies on the page is placed in it, whatever the turn. */
  width: number;
  height: number;
  /** How the page is shown and saved: turned this far clockwise. */
  turn: PageTurn;
}

export interface TextObject {
  id: ObjectId;
  type: "text";
  /** The top-left corner of the text as read. */
  position: Point;
  text: string;
  fontSize: number;
  /**
   * Degrees clockwise as seen, about `position` (not about the box's centre, as a mark turns): the line runs that
   * way from its start, so the text does not shift as it grows. Text put on a turned page is turned back by the
   * page's turn and reads upright; text the file sets sideways keeps its own turn. Left out for upright text.
   */
  rotation?: number;
}

/** What every mark has besides its own fields. */
export interface MarkTurn {
  /**
   * Degrees in [0, 360), clockwise as seen, about the centre of the mark's box. Left out when the mark is not turned;
   * the box (position and size) stays the unturned one.
   */
  rotation?: number;
}

export interface HighlightObject extends MarkTurn {
  id: ObjectId;
  type: "highlight";
  position: Point;
  width: number;
  height: number;
  color: string;
}

export type ShapeKind = "rect" | "ellipse" | "line" | "arrow";

/** How a shape is painted: what the shape tool's settings and the selected-shape bar change. */
export interface ShapeStyle {
  strokeColor: string;
  /** Null leaves the inside see-through, so a box never hides the text it frames. */
  fillColor: string | null;
  /** In page units. */
  strokeWidth: number;
  /** Rounds a rectangle's corners, in page units; other kinds ignore it. */
  cornerRadius: number;
}

export interface ShapeGeometry {
  shapeKind: ShapeKind;
  /** Where the drag started and ended, relative to the object's position: a box's corners, a line's ends. */
  start: Point;
  end: Point;
}

export interface ShapeObject extends ShapeGeometry, ShapeStyle, MarkTurn {
  id: ObjectId;
  type: "shape";
  /** Top-left corner of the box the two ends span. */
  position: Point;
}

export type ShapeFields = Omit<ShapeObject, "id" | "type">;

/** What the shape bar changes: the look, and the kind within its family (box ↔ ellipse, line ↔ arrow). */
export type ShapePatch = Partial<ShapeStyle & Pick<ShapeGeometry, "shapeKind">>;

export type InkBrush = "pen" | "marker" | "highlighter";

/** How a freehand stroke is painted: what the draw tool's settings and the selected-drawing bar change. */
export interface InkStyle {
  color: string;
  /** The thickness setting in page units; the brush widens it (a marker ×2.4, a highlighter ×5). */
  width: number;
  /** 5–100 %; a highlighter ignores it. */
  opacity: number;
}

export interface InkObject extends InkStyle, MarkTurn {
  id: ObjectId;
  type: "ink";
  brush: InkBrush;
  /** Top-left corner of the box the stroke spans. */
  position: Point;
  /** The stroke's points as drawn, relative to `position`. */
  pointList: Point[];
}

export type InkFields = Omit<InkObject, "id" | "type">;

export type InkPatch = Partial<InkStyle>;

/** A line drawn by hand in the signature dialog, in the drawing's own units. */
export interface SignatureStroke {
  pointList: Point[];
  width: number;
}

/**
 * A signature as vectors, in the box it was made in. Lines drawn by hand are kept as lines; typed and uploaded ink is
 * traced into closed outlines. One colour for all of it.
 */
export interface SignatureDrawing {
  /** The box the drawing was made in, cropped to its ink; the mark's own width and height scale it. */
  width: number;
  height: number;
  color: string;
  /** Stroked with round caps and joins. */
  strokeList: SignatureStroke[];
  /** Filled with the non-zero rule: an outer edge runs one way round and a hole the other. */
  outlineList: Point[][];
}

export type SignatureRole = "signature" | "initials";

export interface SignatureObject extends MarkTurn {
  id: ObjectId;
  type: "signature";
  /** Top-left corner of its box. */
  position: Point;
  /** The box on the page, in page units: the drawing fills it with its proportions kept. */
  width: number;
  height: number;
  /** A full signature or initials: drawn alike, told apart for the tools that place them. */
  role: SignatureRole;
  drawing: SignatureDrawing;
}

export type SignatureFields = Omit<SignatureObject, "id" | "type">;

/** What a form field asks for. Fixed once the field is placed. */
export type FormFieldKind = "text" | "checkbox" | "radio" | "dropdown" | "date" | "signature";

/**
 * A place to fill in: on export it becomes a field of the PDF's own form, so any viewer lets its reader fill it in.
 * It lies along the page's lines and is never turned.
 */
export interface FormFieldObject extends MarkTurn {
  id: ObjectId;
  type: "form-field";
  fieldKind: FormFieldKind;
  /** Top-left corner of its box. */
  position: Point;
  width: number;
  height: number;
  /** Its number among the fields of its kind, given when it is placed: the second text field is "Text 2" until named. */
  ordinal: number;
  /** The name its author gave it; empty until then. */
  name: string;
  /** The reader has to fill it in. */
  required: boolean;
  /** Size of the text typed into it, in points; null is Auto: the viewer fits the text to the box. */
  fontSize: number | null;
  /** What the viewer tells the reader about the field, e.g. as its tooltip; empty for none. */
  hint: string;
  /** The text may run over several lines; otherwise it stays on one. */
  multiline: boolean;
  /**
   * The group of a radio button, by its number ("Group 2"): the reader picks one button of a group. A group is one
   * field of the form, its buttons its options. Null for the other kinds.
   */
  radioGroup: number | null;
  /** What the reader picks from in a dropdown, in order; empty for the other kinds. An option may still be empty while it is being written. */
  optionList: readonly string[];
  /** How a date field writes the day; null for the other kinds. */
  dateFormat: DateFormat | null;
  /** What was filled in: the text of a text or date field, the picked option of a dropdown; empty for none and for the other kinds. */
  value: string;
  /** A ticked checkbox, or the picked button of a radio group. */
  checked: boolean;
  /** The signature put in a signature field while filling in, fitted into its box; null until then and for the other kinds. */
  signature: SignatureDrawing | null;
}

export type FormFieldFields = Omit<FormFieldObject, "id" | "type">;

/**
 * Marks are drawn on top of the page: highlights, shapes, freehand strokes, signatures, form fields. They share one
 * lifecycle (insert, patch, move, remove) and stay out of the file's bytes until export. Text is the other kind of
 * object: it lives in the page's own content, so every change to it rewrites the page.
 *
 * A new mark type is one interface added to this union; the generic primitives below carry it as is.
 */
export type MarkObject = HighlightObject | ShapeObject | InkObject | SignatureObject | FormFieldObject;

export type PageObject = TextObject | MarkObject;

export type PageObjectType = PageObject["type"];

export type MarkType = MarkObject["type"];

export type PageObjectOfType<T extends PageObjectType> = Extract<PageObject, { type: T }>;

/** A mark before the core gave it an id. */
export type NewMarkObject = MarkObject extends infer M ? (M extends MarkObject ? Omit<M, "id"> : never) : never;

/**
 * What a patch can change in a mark: anything but its identity, its place and its turn (moving is `move-object`,
 * resizing `resize-mark-object`, turning `rotate-mark-object`).
 */
export type MarkPatch<M extends MarkObject> = Partial<Omit<M, "id" | "type" | "position" | "rotation">>;

export interface InsertTextObjectPrimitive {
  kind: "insert-text-object";
  pageId: PageId;
  position: Point;
  text: string;
  fontSize: number;
  /** See `TextObject.rotation`; left out for upright text. */
  rotation?: number;
}

export interface EditTextObjectPrimitive {
  kind: "edit-text-object";
  pageId: PageId;
  objectId: ObjectId;
  text: string;
}

export interface InsertMarkObjectPrimitive {
  kind: "insert-mark-object";
  pageId: PageId;
  mark: NewMarkObject;
}

/** Changes some of a mark's fields. */
export type PatchMarkObjectPrimitive = {
  [T in MarkType]: {
    kind: "patch-mark-object";
    pageId: PageId;
    objectId: ObjectId;
    /** The core refuses the patch when the object is of another type. */
    markType: T;
    patch: MarkPatch<PageObjectOfType<T>>;
  };
}[MarkType];

/** Removes any object, text or mark. */
export interface RemoveObjectPrimitive {
  kind: "remove-object";
  pageId: PageId;
  objectId: ObjectId;
}

/** Moves any object, text or mark. */
export interface MoveObjectPrimitive {
  kind: "move-object";
  pageId: PageId;
  objectId: ObjectId;
  position: Point;
}

/**
 * Fits a mark into a new box: moves its corner and scales what it draws to the new size. How each type scales is the
 * core's (`mark-rule.ts`), so the feature that drags the handles knows no mark type. Text is not resized this way.
 */
export interface ResizeMarkObjectPrimitive {
  kind: "resize-mark-object";
  pageId: PageId;
  objectId: ObjectId;
  frame: ObjectFrame;
}

/** Turns a mark about its box's centre to the given angle, in degrees clockwise. Text is not turned. */
export interface RotateMarkObjectPrimitive {
  kind: "rotate-mark-object";
  pageId: PageId;
  objectId: ObjectId;
  rotation: number;
}

/** Turns a whole page, with everything on it, to the given turn. */
export interface RotatePagePrimitive {
  kind: "rotate-page";
  pageId: PageId;
  turn: PageTurn;
}

/**
 * Puts a password on the file, a new one in place of the one it has, or takes it off with null: the exported file
 * then asks for it to open. Of the whole document, so no page. The core refuses an empty password.
 */
export interface SetPasswordPrimitive {
  kind: "set-password";
  password: string | null;
}

/** Takes a page out of the document, with everything on it. The core refuses to take the last one. */
export interface RemovePagePrimitive {
  kind: "remove-page";
  pageId: PageId;
}

/** Puts the document's pages in a new order: `pageIdList` must hold exactly the pages the document has. */
export interface OrderPagesPrimitive {
  kind: "order-pages";
  pageIdList: readonly PageId[];
}

/** Changes the document's pages rather than what lies on one. */
export type PagePrimitive = RotatePagePrimitive | RemovePagePrimitive | OrderPagesPrimitive;

/** Changes what lies on one page. */
export type ObjectPrimitive =
  | InsertTextObjectPrimitive
  | InsertMarkObjectPrimitive
  | RemoveObjectPrimitive
  | EditTextObjectPrimitive
  | MoveObjectPrimitive
  | ResizeMarkObjectPrimitive
  | RotateMarkObjectPrimitive
  | PatchMarkObjectPrimitive;

/**
 * How a feature describes a change: each primitive turns the document's state into the next one. There are no
 * inverses: undo goes back to the state before the change.
 */
export type DocumentPrimitive = ObjectPrimitive | PagePrimitive | SetPasswordPrimitive;
