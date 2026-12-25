import type { ObjectBounds, PageId, PageTurn, Point } from "./page";

/**
 * Everything the writer is told and asked. It turns a description of a page's text into PDF bytes and paints what
 * it is given on export; it keeps no document model, no ids and no history. The core owns all of that: it says
 * what each page's text should be, and undo is the core asking for an earlier description again.
 */

/** One piece of text the page should show. */
export interface PageText {
  /**
   * Which of the file's own runs this is: its index in the page's `PdfSource` text run list. Null for text added in
   * the editor. A file run that no entry names is removed from the page.
   */
  sourceIndex: number | null;
  text: string;
  fontSize: number;
  /** Where the text's box starts. A file run given a place other than its own is redrawn there. */
  position: Point;
  /**
   * Degrees clockwise as seen, about `position`: the text runs that way from its start, like text put upright on a
   * turned page. Left out for upright text. The box `measureText` gives is the unturned one, along and across the line.
   */
  rotation?: number;
}

/** 0–1 per channel. */
export interface Rgb {
  r: number;
  g: number;
  b: number;
}

/** Turns a command about a point, as a turned mark is painted: the writer wraps the command in the rotation. */
export interface PaintRotation {
  /** Degrees, clockwise as seen on the page. */
  angle: number;
  /** In view space. */
  center: Point;
}

/**
 * Coordinates are page units in view space: the origin at the page's top-left corner, y growing down, as the
 * editor draws. The writer maps them into its own user space.
 */
export interface FillRectPaint {
  kind: "fill-rect";
  x: number;
  y: number;
  width: number;
  height: number;
  color: Rgb;
  /** 0–1. */
  opacity: number;
  rotation?: PaintRotation;
}

export interface PathStroke {
  color: Rgb;
  width: number;
  /** 0–1. */
  opacity: number;
  lineCap: "butt" | "round";
  lineJoin: "miter" | "round";
}

export interface PathPaint {
  kind: "path";
  /** SVG path data in view space. */
  pathData: string;
  stroke: PathStroke;
  /** Null strokes the path only. */
  fill: Rgb | null;
  blendMode: "normal" | "multiply";
  rotation?: PaintRotation;
}

export type PaintCommand = FillRectPaint | PathPaint;

/** Paint for each page, in order: later commands paint over earlier ones. A page without an entry gets none. */
export type PaintByPageId = Readonly<Record<PageId, readonly PaintCommand[]>>;

/**
 * A form field the file gets on export: a real field of the PDF's form (AcroForm), which any viewer lets its reader
 * fill in, not a picture of one. Its box is in view space, as paint is.
 */
interface FormFieldBase {
  /** The field's name in the form: unique in the file and without a period, which would nest it under another. */
  name: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** The viewer asks for it before the form counts as done. */
  required: boolean;
  /** The field's description for the reader, which viewers show as its tooltip; empty for none. */
  hint: string;
  /**
   * Quarter turns, in degrees clockwise as seen, of the field about its box's centre: a field put upright on a turned
   * page. The box stays the unturned one, as a mark's does. Left out for an upright field.
   */
  rotation?: number;
}

export interface TextFormField extends FormFieldBase {
  kind: "text";
  /** Size of the text typed into it, in points; null lets the viewer fit the text to the box. */
  fontSize: number | null;
  /** The text may run over several lines. */
  multiline: boolean;
  /** What is filled in; empty for nothing. */
  value: string;
}

/** A box the reader ticks or leaves empty. */
export interface CheckBoxFormField extends FormFieldBase {
  kind: "checkbox";
  checked: boolean;
}

/**
 * One button of a radio group. The group is the field: its buttons share `name`, `required` and `hint`, and may
 * lie on different pages; the reader picks one of them.
 */
export interface RadioButtonFormField extends FormFieldBase {
  kind: "radio";
  /** What picking this button puts in the field: unique in its group. */
  option: string;
  /** This button is the one picked in its group. */
  checked: boolean;
}

/** A list the reader picks one option from. */
export interface DropdownFormField extends FormFieldBase {
  kind: "dropdown";
  /** Size of the picked option's text, in points; null lets the viewer fit it to the box. */
  fontSize: number | null;
  /** The options in order: none empty, none twice. */
  optionList: readonly string[];
  /** The picked option, one of `optionList`; empty for none. */
  value: string;
}

/**
 * How a date is written, by its parts: Month is the month's full name, Mon its first three letters, MM and DD
 * two digits, D the day without a leading zero.
 */
export type DateFormat = "Month D, YYYY" | "Mon D, YYYY" | "MM/DD/YYYY" | "DD.MM.YYYY" | "YYYY-MM-DD";

/** A text field for a day: the viewer takes a date in `dateFormat` and writes it that way. */
export interface DateFormField extends FormFieldBase {
  kind: "date";
  /** Size of the text, in points; null lets the viewer fit it to the box. */
  fontSize: number | null;
  dateFormat: DateFormat;
  /** The date filled in, written in `dateFormat`; empty for none. */
  value: string;
}

/** A place to sign: a viewer with signing lets the reader put a digital signature in it. */
export interface SignatureFormField extends FormFieldBase {
  kind: "signature";
}

export type FormField = TextFormField | CheckBoxFormField | RadioButtonFormField | DropdownFormField | DateFormField | SignatureFormField;

/** The form fields of each page, in order. A page without an entry gets none. */
export type FormFieldsByPageId = Readonly<Record<PageId, readonly FormField[]>>;

/** One page of the exported file: which of the file's pages it is, and how it is turned. */
export interface ExportPage {
  pageId: PageId;
  turn: PageTurn;
}

export interface DocumentWriter {
  /** The file as it stands: the same array until `renderPageText` rewrites a page. */
  getBytes(): Uint8Array;
  /**
   * Rebuilds the page from the file's original content so it shows exactly `textList`. All or nothing: if it
   * throws, the page and the bytes stay as they were.
   */
  renderPageText(pageId: PageId, textList: readonly PageText[]): Promise<void>;
  /** The box the text takes on the page, as the writer sets it. */
  measureText(pageId: PageId, text: PageText): ObjectBounds;
  /**
   * The file as it stands, with `paint` painted over a copy of its pages and `formFields` added to the copy's form.
   * `pageList` gives the copy's pages in their new order and turn; a page it leaves out is dropped, with the form's
   * fields that live only on it. Without `pageList` the pages stay as the file has them. With a `password` (not
   * empty) the file opens only with it: everything in it is encrypted with AES-256; without one it opens for anyone.
   * The live document stays as it was. The file is taken as it stands at the call: a page rebuilt while it is being
   * saved does not get in.
   */
  save(paint: PaintByPageId, formFields: FormFieldsByPageId, pageList?: readonly ExportPage[], password?: string | null): Promise<Uint8Array>;
  close(): void;
}
