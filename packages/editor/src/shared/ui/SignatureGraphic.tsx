import type { SignatureDrawing } from "@editor/document/model/primitive";
import { signaturePathSet } from "@editor/geometry/signature-path";

interface SignatureGraphicProps {
  drawing: SignatureDrawing;
  width: number;
  height: number;
  className?: string;
}

/** A signature's vectors fitted into a box: the same paths the export paints, so the file matches the screen. */
export function SignatureGraphic({ drawing, width, height, className }: SignatureGraphicProps) {
  const { strokeList, outlinePathData } = signaturePathSet(drawing, { width, height });

  return (
    <svg className={className} width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden style={{ display: "block", overflow: "visible" }}>
      {outlinePathData !== "" && <path d={outlinePathData} fill={drawing.color} fillRule="nonzero" />}
      {strokeList.map(({ pathData, width: strokeWidth }, index) => (
        <path
          key={index}
          d={pathData}
          fill="none"
          stroke={drawing.color}
          strokeWidth={strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  );
}
