import { useEffect, useRef, useState, type PointerEvent } from "react";
import type { Point, SignatureStroke } from "@editor/document/model/primitive";
import { inkPathData } from "@editor/geometry/ink-path";
import { useText } from "@/shared/i18n/use-text";
import { signatureTexts } from "../config/texts";
import { drawingFromStrokes } from "../model/build-drawing";
import { DEFAULT_SIGNATURE_COLOR, PAD_STROKE_WIDTH } from "../model/signature-config";
import type { SignatureResult } from "../model/signature-result";
import { InkColorSwitch } from "./InkColorSwitch";
import styles from "./SignatureDialog.module.scss";

/** Points closer than this (CSS pixels) to the last one are skipped: the smoothing does the rest. */
const MIN_POINT_DISTANCE = 1.5;

interface DrawPadProps {
  onChange: (result: SignatureResult | null) => void;
}

/** Sign with the mouse, a finger or a pen. Lines are smoothed as the draw tool smooths them, and kept as vectors. */
export function DrawPad({ onChange }: DrawPadProps) {
  const text = useText(signatureTexts);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [strokeList, setStrokeList] = useState<SignatureStroke[]>([]);
  const [color, setColor] = useState(DEFAULT_SIGNATURE_COLOR);
  const drawingRef = useRef<Point[] | null>(null);

  // Redraws every line at the canvas's own resolution.
  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");

    if (canvas === null || canvas === undefined || context === null || context === undefined) return;

    const ratio = window.devicePixelRatio || 1;
    const { width, height } = canvas.getBoundingClientRect();

    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);
    context.strokeStyle = color;
    context.lineCap = "round";
    context.lineJoin = "round";

    for (const stroke of strokeList) {
      context.lineWidth = stroke.width;
      context.stroke(new Path2D(inkPathData(stroke.pointList)));
    }
  }, [strokeList, color]);

  useEffect(() => {
    const drawing = drawingFromStrokes(strokeList, color);

    onChange(drawing === null ? null : { drawing, source: "draw" });
  }, [strokeList, color, onChange]);

  const pointOf = (event: PointerEvent<HTMLCanvasElement>): Point => {
    const box = event.currentTarget.getBoundingClientRect();

    return { x: Math.round((event.clientX - box.left) * 10) / 10, y: Math.round((event.clientY - box.top) * 10) / 10 };
  };

  const handlePointerDown = (event: PointerEvent<HTMLCanvasElement>) => {
    if (event.button !== 0) return;

    event.currentTarget.setPointerCapture(event.pointerId);
    drawingRef.current = [pointOf(event)];
    setStrokeList((list) => [...list, { pointList: drawingRef.current ?? [], width: PAD_STROKE_WIDTH }]);
  };

  const handlePointerMove = (event: PointerEvent<HTMLCanvasElement>) => {
    const pointList = drawingRef.current;
    const last = pointList?.at(-1);

    if (pointList === null || last === undefined) return;

    const point = pointOf(event);

    if (Math.hypot(point.x - last.x, point.y - last.y) < MIN_POINT_DISTANCE) return;

    const next = [...pointList, point];

    drawingRef.current = next;
    setStrokeList((list) => [...list.slice(0, -1), { pointList: next, width: PAD_STROKE_WIDTH }]);
  };

  return (
    <div className={styles.pane}>
      <div className={styles.pad}>
        <canvas
          ref={canvasRef}
          className={styles.canvas}
          aria-label={text("signature.drawHint")}
          role="img"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={() => (drawingRef.current = null)}
          onPointerCancel={() => (drawingRef.current = null)}
        />
        <span className={styles.baseline} aria-hidden />
        {strokeList.length === 0 && <span className={styles.padHint}>{text("signature.drawHint")}</span>}
      </div>
      <div className={styles.row}>
        <InkColorSwitch color={color} onChange={setColor} />
        <button type="button" className={styles.linkButton} disabled={strokeList.length === 0} onClick={() => setStrokeList([])}>
          {text("signature.clear")}
        </button>
      </div>
    </div>
  );
}
