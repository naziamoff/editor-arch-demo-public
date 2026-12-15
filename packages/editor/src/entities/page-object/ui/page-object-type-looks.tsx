import type { PageObjectOfType } from "@editor/document/model/primitive";
import { InkGraphic } from "./InkGraphic";
import type { PageObjectTypeLook } from "./page-object-type";
import { ShapeGraphic } from "./ShapeGraphic";
import styles from "./PageObjectType.module.scss";

/** How the page and the thumbnails show the object types this entity draws; the app's registry puts them together. */
export const textTypeLook: PageObjectTypeLook<PageObjectOfType<"text">> = {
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
};

export const highlightTypeLook: PageObjectTypeLook<PageObjectOfType<"highlight">> = {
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
};

export const shapeTypeLook: PageObjectTypeLook<PageObjectOfType<"shape">> = {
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
};

export const inkTypeLook: PageObjectTypeLook<PageObjectOfType<"ink">> = {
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
};
