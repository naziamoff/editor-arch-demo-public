import { useLayoutEffect, useRef, useState, type CSSProperties, type InputHTMLAttributes } from "react";

/** The caret is drawn just past the last glyph; leave it a pixel or two so it is never clipped. */
const CARET_ALLOWANCE_PX = 2;

interface AutoWidthInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "value"> {
  value: string;
  /** Upper bound in CSS px, e.g. the room left before the page edge. */
  maxWidth: number;
}

/**
 * An input exactly as wide as its rendered text. A hidden mirror with the same class and font size is laid
 * out by the browser and measured, so padding, border, font and kerning all come from the real styles.
 */
export function AutoWidthInput({ value, placeholder, maxWidth, className, style, ...inputProps }: AutoWidthInputProps) {
  const mirrorRef = useRef<HTMLSpanElement>(null);
  const [measuredWidth, setMeasuredWidth] = useState<number | null>(null);

  useLayoutEffect(() => {
    const mirror = mirrorRef.current;

    // offsetWidth is the layout width: unaffected by ancestor transforms such as the page zoom.
    if (mirror !== null) setMeasuredWidth(mirror.offsetWidth + CARET_ALLOWANCE_PX);
  });

  const mirrorStyle: CSSProperties = {
    position: "absolute",
    top: 0,
    left: 0,
    width: "auto",
    minWidth: 0,
    whiteSpace: "pre",
    visibility: "hidden",
    pointerEvents: "none",
    fontSize: style?.fontSize,
  };

  return (
    <>
      <span ref={mirrorRef} aria-hidden className={className} style={mirrorStyle}>
        {value.length > 0 ? value : (placeholder ?? "")}
      </span>
      <input
        {...inputProps}
        className={className}
        placeholder={placeholder}
        value={value}
        style={{ ...style, width: measuredWidth === null ? undefined : Math.min(maxWidth, measuredWidth) }}
      />
    </>
  );
}
