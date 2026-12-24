import { inkAppearance, inkBounds, inkPathData } from "@editor/geometry/ink-path";
import { isClosedShape, shapeBounds, shapePathData } from "@editor/geometry/shape-path";
import { boxCenter, normalizeDegrees } from "@editor/geometry/rotation";
import { signaturePathSet } from "@editor/geometry/signature-path";
import type { FormField, PaintCommand, Rgb } from "@editor/engine-contract/document-writer";
import { formFieldName, radioGroupName } from "./form-field-name";
import type { MarkObject, MarkType, ObjectBounds, ObjectFrame, PageObjectOfType, Point } from "./primitive";

/** How a highlight shows through: the text under it stays readable. */
const HIGHLIGHT_OPACITY = 0.45;

/** How the core measures and exports one mark type. Methods, not function properties: a rule for one type then also fits `MarkRule<MarkObject>`. */
interface MarkRule<M extends MarkObject> {
  bounds(mark: M): ObjectBounds;
  /** What the writer paints for the mark on export, so the file shows it as the editor does. */
  paint(mark: M): PaintCommand[];
  /** The fields the mark adds to the file's form on export; only a form field adds any. */
  formFields(mark: M): FormField[];
  /** The mark fitted into a new box: its corner moved there, what it draws scaled to the box's size. */
  resize(mark: M, frame: ObjectFrame): M;
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Scales points kept relative to a mark's corner from one size to another. A side that had no length (a level line)
 * keeps none: there is nothing to stretch along it.
 */
function scalePointList(pointList: readonly Point[], from: ObjectBounds, to: ObjectBounds): Point[] {
  const scaleX = from.width === 0 ? 1 : to.width / from.width;
  const scaleY = from.height === 0 ? 1 : to.height / from.height;

  return pointList.map((point) => ({ x: round(point.x * scaleX), y: round(point.y * scaleY) }));
}

/** A CSS colour as the editor stores it: `#rrggbb` or `rgb(…)`. Anything else paints yellow, so it is never lost. */
export function toRgb(cssColor: string): Rgb {
  const normalized = cssColor.trim();
  const hexMatch = /^#([0-9a-f]{6})$/i.exec(normalized);

  if (hexMatch !== null && hexMatch[1] !== undefined) {
    const value = parseInt(hexMatch[1], 16);

    return { r: ((value >> 16) & 0xff) / 255, g: ((value >> 8) & 0xff) / 255, b: (value & 0xff) / 255 };
  }

  const rgbMatch = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(normalized);

  if (rgbMatch !== null && rgbMatch[1] !== undefined && rgbMatch[2] !== undefined && rgbMatch[3] !== undefined) {
    return { r: Number(rgbMatch[1]) / 255, g: Number(rgbMatch[2]) / 255, b: Number(rgbMatch[3]) / 255 };
  }

  return { r: 1, g: 1, b: 0 };
}

/** Marks other than form fields add nothing to the file's form. */
const NO_FORM_FIELDS = (): FormField[] => [];

/** One rule per mark type: a new type without one fails to compile. Nothing outside the core knows mark types. */
const MARK_RULE_BY_TYPE: { readonly [T in MarkType]: MarkRule<PageObjectOfType<T>> } = {
  highlight: {
    bounds: (highlight) => ({ width: highlight.width, height: highlight.height }),
    paint: (highlight) => [
      {
        kind: "fill-rect",
        x: highlight.position.x,
        y: highlight.position.y,
        width: highlight.width,
        height: highlight.height,
        color: toRgb(highlight.color),
        opacity: HIGHLIGHT_OPACITY,
      },
    ],
    resize: (highlight, { position, width, height }) => ({ ...highlight, position, width, height }),
    formFields: NO_FORM_FIELDS,
  },
  // The same path as on screen, round caps, the fill only inside a closed shape.
  shape: {
    bounds: (shape) => shapeBounds(shape),
    paint: (shape) => [
      {
        kind: "path",
        pathData: shapePathData(shape, shape.position),
        stroke: { color: toRgb(shape.strokeColor), width: shape.strokeWidth, opacity: 1, lineCap: "round", lineJoin: "miter" },
        fill: shape.fillColor !== null && isClosedShape(shape.shapeKind) ? toRgb(shape.fillColor) : null,
        blendMode: "normal",
      },
    ],
    // Both ends scale with the box, so a line keeps its direction and a box its corners. Stroke and radius stay.
    resize: (shape, frame) => {
      const [start, end] = scalePointList([shape.start, shape.end], shapeBounds(shape), frame) as [Point, Point];

      return { ...shape, position: frame.position, start, end };
    },
    formFields: NO_FORM_FIELDS,
  },
  // The same smoothed path as on screen, round caps and joins, the brush's look.
  ink: {
    bounds: (ink) => inkBounds(ink.pointList),
    paint: (ink) => {
      const { strokeWidth, opacity, blendMode } = inkAppearance(ink.brush, ink.width, ink.opacity);

      return [
        {
          kind: "path",
          pathData: inkPathData(ink.pointList, ink.position),
          stroke: { color: toRgb(ink.color), width: strokeWidth, opacity, lineCap: "round", lineJoin: "round" },
          fill: null,
          blendMode,
        },
      ];
    },
    // The stroke's points scale with the box; its thickness stays, as a pen's would.
    resize: (ink, frame) => ({ ...ink, position: frame.position, pointList: scalePointList(ink.pointList, inkBounds(ink.pointList), frame) }),
    formFields: NO_FORM_FIELDS,
  },
  // The same vectors as on screen, fitted into the box: traced outlines filled, hand-drawn lines stroked. An outline
  // is given a stroke of width 0 in its own colour, so it paints as a fill whether or not the writer strokes it.
  signature: {
    bounds: (signature) => ({ width: signature.width, height: signature.height }),
    paint: (signature) => {
      const { strokeList, outlinePathData } = signaturePathSet(signature.drawing, signature, signature.position);
      const color = toRgb(signature.drawing.color);
      const outlineList: PaintCommand[] = outlinePathData === ""
        ? []
        : [
            {
              kind: "path",
              pathData: outlinePathData,
              stroke: { color, width: 0, opacity: 1, lineCap: "butt", lineJoin: "miter" },
              fill: color,
              blendMode: "normal",
            },
          ];

      return [
        ...outlineList,
        ...strokeList.map(({ pathData, width }): PaintCommand => ({
          kind: "path",
          pathData,
          stroke: { color, width, opacity: 1, lineCap: "round", lineJoin: "round" },
          fill: null,
          blendMode: "normal",
        })),
      ];
    },
    // The drawing already scales into its box with its proportions kept; the handles keep the box's too.
    resize: (signature, { position, width, height }) => ({ ...signature, position, width, height }),
    formFields: NO_FORM_FIELDS,
  },
  // Nothing is painted: the field's own widget shows it, as the viewer draws it.
  "form-field": {
    bounds: (field) => ({ width: field.width, height: field.height }),
    // Only a signed signature field paints: its signature, as a signature mark in the field's box would.
    paint: (field) =>
      field.signature === null
        ? []
        : MARK_RULE_BY_TYPE.signature.paint({
            id: field.id,
            type: "signature",
            position: field.position,
            width: field.width,
            height: field.height,
            role: "signature",
            drawing: field.signature,
          }),
    resize: (field, { position, width, height }) => ({ ...field, position, width, height }),
    formFields: (field) => {
      const base = {
        name: formFieldName(field),
        x: field.position.x,
        y: field.position.y,
        width: field.width,
        height: field.height,
        required: field.required,
        hint: field.hint,
        ...(field.rotation === undefined ? {} : { rotation: field.rotation }),
      };

      // A checkbox and a signature have no text, so no size or lines for them. A radio button is an option of its group's field.
      if (field.fieldKind === "checkbox") return [{ kind: "checkbox", ...base, checked: field.checked }];
      // A signed field is signed on the page; the form has nothing left to ask there.
      if (field.fieldKind === "signature") return field.signature === null ? [{ kind: "signature", ...base }] : [];
      if (field.fieldKind === "radio") {
        return [{ kind: "radio", ...base, name: radioGroupName(field.radioGroup ?? 0), option: base.name, hint: "", checked: field.checked }];
      }

      if (field.fieldKind === "dropdown") {
        // An option still being written is not one yet, and a second of the same text would be the same option.
        const optionList = [...new Set(field.optionList.map((option) => option.trim()).filter((option) => option !== ""))];

        const value = optionList.includes(field.value.trim()) ? field.value.trim() : "";

        return [{ kind: "dropdown", ...base, fontSize: field.fontSize, optionList, value }];
      }

      if (field.fieldKind === "date") return [{ kind: "date", ...base, fontSize: field.fontSize, dateFormat: field.dateFormat ?? "MM/DD/YYYY", value: field.value }];

      return [{ kind: "text", ...base, fontSize: field.fontSize, multiline: field.multiline, value: field.value }];
    },
  },
};

function ruleOf(mark: MarkObject): MarkRule<MarkObject> {
  return MARK_RULE_BY_TYPE[mark.type];
}

export function markBounds(mark: MarkObject): ObjectBounds {
  return ruleOf(mark).bounds(mark);
}

/** The mark fitted into a new box; `resize-mark-object` applies it, the editor previews the drag with it. */
export function resizeMark<M extends MarkObject>(mark: M, frame: ObjectFrame): M {
  return ruleOf(mark).resize(mark, frame) as M;
}

/** The mark turned to `rotation` degrees clockwise; an angle of a whole turn leaves the field out. */
export function rotateMark<M extends MarkObject>(mark: M, rotation: number): M {
  const { rotation: _previous, ...unturned } = mark;
  const angle = normalizeDegrees(Math.round(rotation * 100) / 100);

  return (angle === 0 ? unturned : { ...unturned, rotation: angle }) as M;
}

/**
 * The fields the mark adds to the file's form. Two fields of the file may end up with the same name here; the
 * session makes the names unique across the document (`uniqueFormFieldNames`).
 */
export function markFormFields(mark: MarkObject): FormField[] {
  return ruleOf(mark).formFields(mark);
}

/** What the writer paints for the mark; a turned mark's commands carry its turn about its box's centre. */
export function markPaint(mark: MarkObject): PaintCommand[] {
  const commandList = ruleOf(mark).paint(mark);
  const angle = mark.rotation ?? 0;

  if (angle === 0) return commandList;

  const rotation = { angle, center: boxCenter(mark.position, markBounds(mark)) };

  return commandList.map((command) => ({ ...command, rotation }));
}
