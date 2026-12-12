import type { ShapeGeometry, ShapeStyle } from "@editor/document/model/primitive";
import { isClosedShape, shapeBounds, shapePathData } from "@editor/geometry/shape-path";
import styles from "./ShapeGraphic.module.scss";

/** A pointer this close to an unfilled shape's outline (in page units) still picks it. */
const MIN_HIT_WIDTH = 14;

interface ShapeGraphicProps {
  shape: ShapeGeometry & ShapeStyle;
  /**
   * Adds an invisible, wider copy that takes the pointer: the outline of an unfilled shape, the whole of a
   * filled one, so text framed by a box stays clickable.
   */
  withHitArea?: boolean;
}

/** Draws a shape inside its own box: the box's top-left corner is the SVG's origin. */
export function ShapeGraphic({ shape, withHitArea = false }: ShapeGraphicProps) {
  const pathData = shapePathData(shape);
  const { width, height } = shapeBounds(shape);
  const isFilled = shape.fillColor !== null && isClosedShape(shape.shapeKind);

  return (
    <svg className={styles.graphic} width={Math.max(1, width)} height={Math.max(1, height)} aria-hidden>
      <path
        d={pathData}
        fill={isFilled ? (shape.fillColor ?? "none") : "none"}
        stroke={shape.strokeColor}
        strokeWidth={shape.strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {withHitArea && (
        <path
          className={styles.hitArea}
          data-hit={isFilled ? "area" : "outline"}
          d={pathData}
          fill={isFilled ? "transparent" : "none"}
          stroke="transparent"
          strokeWidth={Math.max(MIN_HIT_WIDTH, shape.strokeWidth + 8)}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
}
