import type { PageObject } from "@editor/document/model/primitive";
import { InkGraphic } from "./InkGraphic";
import { FormFieldGraphic, FormFieldThumbnail } from "./FormFieldGraphic";
import type { PageObjectTypeEntry, PageObjectTypeRegistry } from "./page-object-type";
import { ShapeGraphic } from "./ShapeGraphic";
import { SignatureGraphic } from "@/shared/ui/SignatureGraphic";
import styles from "./PageObjectType.module.scss";

const MARK_LAYER = 0;
const TEXT_LAYER = 1;

/**
 * Every object type the document can hold. It does not depend on which features a surface turns on: a document
 * with drawings shows them even where the draw tool is off.
 */
const PAGE_OBJECT_TYPE_REGISTRY: PageObjectTypeRegistry = {
  text: {
    layer: TEXT_LAYER,
    boxClassName: styles.textBox,
    renderOnPage: () => null,
    renderOnThumbnail: (text) => (
      <span className={styles.textMark} style={{ left: text.position.x, top: text.position.y, fontSize: text.fontSize }}>
        {text.text}
      </span>
    ),
    initialBounds: () => ({ width: 0, height: 0 }),
    resizeMode: null,
    rotatable: false,
  },
  highlight: {
    layer: MARK_LAYER,
    boxClassName: styles.highlightBox,
    renderOnPage: (highlight) => <span className={styles.fill} style={{ backgroundColor: highlight.color }} />,
    renderOnThumbnail: (highlight) => (
      <div
        className={styles.highlightMark}
        style={{
          left: highlight.position.x,
          top: highlight.position.y,
          width: highlight.width,
          height: highlight.height,
          backgroundColor: highlight.color,
        }}
      />
    ),
    initialBounds: (highlight) => ({ width: highlight.width, height: highlight.height }),
    resizeMode: "free",
    rotatable: false,
  },
  shape: {
    layer: MARK_LAYER,
    boxClassName: styles.vectorBox,
    // The box lets the pointer through; the shape's own hit area takes it, so framed text stays clickable.
    renderOnPage: (shape) => <ShapeGraphic shape={shape} withHitArea />,
    renderOnThumbnail: (shape) => (
      <div className={styles.vectorMark} style={{ left: shape.position.x, top: shape.position.y }}>
        <ShapeGraphic shape={shape} />
      </div>
    ),
    initialBounds: () => ({ width: 0, height: 0 }),
    resizeMode: "free",
    rotatable: true,
  },
  ink: {
    layer: MARK_LAYER,
    boxClassName: styles.vectorBox,
    renderOnPage: (ink) => <InkGraphic ink={ink} withHitArea />,
    renderOnThumbnail: (ink) => (
      <div className={styles.vectorMark} style={{ left: ink.position.x, top: ink.position.y }}>
        <InkGraphic ink={ink} />
      </div>
    ),
    initialBounds: () => ({ width: 0, height: 0 }),
    resizeMode: "free",
    rotatable: true,
  },
  // The whole box takes the pointer: a signature is small and its ink is thin.
  signature: {
    layer: MARK_LAYER,
    boxClassName: styles.signatureBox,
    renderOnPage: (signature) => <SignatureGraphic drawing={signature.drawing} width={signature.width} height={signature.height} />,
    renderOnThumbnail: (signature) => (
      <div className={styles.vectorMark} style={{ left: signature.position.x, top: signature.position.y }}>
        <SignatureGraphic drawing={signature.drawing} width={signature.width} height={signature.height} />
      </div>
    ),
    initialBounds: (signature) => ({ width: signature.width, height: signature.height }),
    resizeMode: "keep-ratio",
    rotatable: true,
  },
  // A field lies along the page's lines, so it is never turned; its box is where the reader writes.
  "form-field": {
    layer: MARK_LAYER,
    boxClassName: styles.formFieldBox,
    renderOnPage: (field) => <FormFieldGraphic field={field} />,
    renderOnThumbnail: (field) => <FormFieldThumbnail field={field} />,
    initialBounds: (field) => ({ width: field.width, height: field.height }),
    resizeMode: "free",
    rotatable: false,
  },
};

export function pageObjectTypeOf(pageObject: PageObject): PageObjectTypeEntry<PageObject> {
  return PAGE_OBJECT_TYPE_REGISTRY[pageObject.type];
}
