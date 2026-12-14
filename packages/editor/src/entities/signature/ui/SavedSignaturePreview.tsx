import type { SignatureDrawing } from "@editor/document/model/primitive";
import { SignatureGraphic } from "@/shared/ui/SignatureGraphic";
import { placedSize } from "../model/build-drawing";
import styles from "./SavedSignaturePreview.module.scss";

const HEIGHT = 24;
const MAX_WIDTH = 120;

/** The saved signature, small, in the tool's options bar. */
export function SavedSignaturePreview({ drawing, label }: { drawing: SignatureDrawing; label: string }) {
  const size = placedSize(drawing, HEIGHT);
  const fit = Math.min(1, MAX_WIDTH / size.width);

  return (
    <span className={styles.preview} role="img" aria-label={label} title={label}>
      <SignatureGraphic drawing={drawing} width={size.width * fit} height={size.height * fit} />
    </span>
  );
}
