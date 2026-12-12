import type { PageObject } from "@editor/document/model/primitive";
import { InkGraphic } from "./InkGraphic";
import type { PageObjectTypeEntry, PageObjectTypeRegistry } from "./page-object-type";
import { ShapeGraphic } from "./ShapeGraphic";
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
  },
};

export function pageObjectTypeOf(pageObject: PageObject): PageObjectTypeEntry<PageObject> {
  return PAGE_OBJECT_TYPE_REGISTRY[pageObject.type];
}
