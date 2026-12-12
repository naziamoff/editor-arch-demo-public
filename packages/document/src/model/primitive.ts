import type { ObjectBounds, ObjectId, PageId, Point } from "@editor/engine-contract/page";

/** Ids, points and bounds are shared with the engines, so they are defined in their contract. */
export type { ObjectBounds, ObjectId, PageId, Point } from "@editor/engine-contract/page";

export interface PageInfo {
  id: PageId;
  width: number;
  height: number;
}

export interface TextObject {
  id: ObjectId;
  type: "text";
  position: Point;
  text: string;
  fontSize: number;
}

export interface HighlightObject {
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

export interface ShapeObject extends ShapeGeometry, ShapeStyle {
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

export interface InkObject extends InkStyle {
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

/**
 * Marks are drawn on top of the page: highlights, shapes, freehand strokes. They share one lifecycle (insert,
 * patch, move, remove) and stay out of the file's bytes until export. Text is the other kind of object: it lives
 * in the page's own content, so every change to it rewrites the page.
 *
 * A new mark type is one interface added to this union; the generic primitives below carry it as is.
 */
export type MarkObject = HighlightObject | ShapeObject | InkObject;

export type PageObject = TextObject | MarkObject;

export type PageObjectType = PageObject["type"];

export type MarkType = MarkObject["type"];

export type PageObjectOfType<T extends PageObjectType> = Extract<PageObject, { type: T }>;

/** A mark before the core gave it an id. */
export type NewMarkObject = MarkObject extends infer M ? (M extends MarkObject ? Omit<M, "id"> : never) : never;

/** What a patch can change in a mark: anything but its identity and its place (moving is `move-object`). */
export type MarkPatch<M extends MarkObject> = Partial<Omit<M, "id" | "type" | "position">>;

export interface InsertTextObjectPrimitive {
  kind: "insert-text-object";
  pageId: PageId;
  position: Point;
  text: string;
  fontSize: number;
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
 * How a feature describes a change: each primitive turns the document's state into the next one. There are no
 * inverses: undo goes back to the state before the change.
 */

export type DocumentPrimitive =
  | InsertTextObjectPrimitive
  | InsertMarkObjectPrimitive
  | RemoveObjectPrimitive
  | EditTextObjectPrimitive
  | MoveObjectPrimitive
  | PatchMarkObjectPrimitive;
