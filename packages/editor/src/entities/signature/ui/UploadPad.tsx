import { useEffect, useRef, useState, type DragEvent } from "react";
import type { SignatureDrawing } from "@editor/document/model/primitive";
import { useReportError } from "@/shared/error-reporting/ErrorReportingProvider";
import type { MessageKey } from "@/shared/i18n/messages";
import { useTranslations } from "@/shared/i18n/use-translations";
import { SignatureGraphic } from "@/shared/ui/SignatureGraphic";
import { placedSize } from "../model/build-drawing";
import { MAX_UPLOAD_BYTES, UPLOAD_TYPE_LIST } from "../model/signature-config";
import type { SignatureResult } from "../model/signature-result";
import { tracePicture } from "./trace-picture";
import styles from "./SignatureDialog.module.scss";

const PREVIEW_HEIGHT = 120;
const PREVIEW_MAX_WIDTH = 480;

interface UploadPadProps {
  onChange: (result: SignatureResult | null) => void;
}

/** A PNG or JPEG of a signature, up to 5 MB: its ink is traced into outlines and shown as it will be placed. */
export function UploadPad({ onChange }: UploadPadProps) {
  const t = useTranslations();
  const reportError = useReportError();
  const inputRef = useRef<HTMLInputElement>(null);
  const [drawing, setDrawing] = useState<SignatureDrawing | null>(null);
  const [errorKey, setErrorKey] = useState<MessageKey | null>(null);
  const [isReading, setIsReading] = useState(false);

  useEffect(() => onChange(drawing === null ? null : { drawing, source: "upload" }), [drawing, onChange]);

  const read = async (file: File | undefined) => {
    if (file === undefined) return;

    setDrawing(null);

    if (!UPLOAD_TYPE_LIST.includes(file.type)) return setErrorKey("signature.uploadWrongType");
    if (file.size > MAX_UPLOAD_BYTES) return setErrorKey("signature.uploadTooLarge");

    setErrorKey(null);
    setIsReading(true);

    try {
      const traced = await tracePicture(file);

      if (traced === null) setErrorKey("signature.uploadNoInk");

      setDrawing(traced);
    } catch (error) {
      // The user sees a message and can pick another picture; the host still learns why this one failed.
      reportError(error, { operation: "signature.trace", facts: { fileType: file.type, byteLength: file.size } });
      setErrorKey("signature.uploadFailed");
    } finally {
      setIsReading(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    void read(event.dataTransfer.files[0]);
  };

  const preview = drawing === null ? null : placedSize(drawing, PREVIEW_HEIGHT);
  const previewScale = preview === null ? 1 : Math.min(1, PREVIEW_MAX_WIDTH / preview.width);

  return (
    <div className={styles.pane}>
      <div className={styles.drop} onDragOver={(event) => event.preventDefault()} onDrop={handleDrop} aria-busy={isReading}>
        {drawing !== null && preview !== null ? (
          <SignatureGraphic drawing={drawing} width={preview.width * previewScale} height={preview.height * previewScale} />
        ) : (
          <span className={styles.padHint}>{t("signature.uploadHint")}</span>
        )}
      </div>
      <div className={styles.row}>
        <button type="button" className={styles.secondaryButton} onClick={() => inputRef.current?.click()}>
          {t("signature.uploadPick")}
        </button>
        <input
          ref={inputRef}
          type="file"
          accept={UPLOAD_TYPE_LIST.join(",")}
          hidden
          onChange={(event) => {
            void read(event.target.files?.[0]);
            event.target.value = "";
          }}
        />
        {errorKey !== null && (
          <span className={styles.error} role="alert">
            {t(errorKey)}
          </span>
        )}
      </div>
    </div>
  );
}
