import { useCallback, useState } from "react";
import { Dialog } from "@editor/ui-kit/Dialog";
import type { MessageKey } from "@/shared/i18n/messages";
import { useTranslations } from "@/shared/i18n/use-translations";
import type { SignatureResult, SignatureSource } from "../model/signature-result";
import { DrawPad } from "./DrawPad";
import { TypePad } from "./TypePad";
import { UploadPad } from "./UploadPad";
import styles from "./SignatureDialog.module.scss";

const TAB_LABEL_KEY: Record<SignatureSource, MessageKey> = {
  draw: "signature.tab.draw",
  type: "signature.tab.type",
  upload: "signature.tab.upload",
};

interface SignatureDialogProps {
  isOpen: boolean;
  titleKey: MessageKey;
  /** Shown in the typed styles until something is typed: a name, or initials. */
  typePlaceholderKey: MessageKey;
  /** The ways to make it, in tab order. */
  sourceList: readonly SignatureSource[];
  onUse: (result: SignatureResult) => void;
  onClose: () => void;
}

/**
 * Makes a signature: draw it, type it in a handwriting style, or upload a picture of it. Every way gives vectors,
 * cropped to the ink; "Use" hands them over.
 */
export function SignatureDialog({ isOpen, titleKey, typePlaceholderKey, sourceList, onUse, onClose }: SignatureDialogProps) {
  const t = useTranslations();
  const [source, setSource] = useState<SignatureSource>(sourceList[0] ?? "draw");
  const [result, setResult] = useState<SignatureResult | null>(null);
  const handleChange = useCallback((next: SignatureResult | null) => setResult(next), []);

  const selectSource = (next: SignatureSource) => {
    setResult(null);
    setSource(next);
  };

  return (
    <Dialog
      isOpen={isOpen}
      title={t(titleKey)}
      closeLabel={t("signature.close")}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={styles.secondaryButton} onClick={onClose}>
            {t("signature.cancel")}
          </button>
          <button
            type="button"
            className={styles.primaryButton}
            disabled={result === null}
            onClick={() => result !== null && onUse(result)}
          >
            {t("signature.use")}
          </button>
        </>
      }
    >
      <div className={styles.tabs} role="tablist" aria-label={t("signature.tabsLabel")}>
        {sourceList.map((tab) => (
          <button
            key={tab}
            type="button"
            role="tab"
            id={`signature-tab-${tab}`}
            className={styles.tab}
            aria-selected={tab === source}
            aria-controls="signature-tab-panel"
            onClick={() => selectSource(tab)}
          >
            {t(TAB_LABEL_KEY[tab])}
          </button>
        ))}
      </div>
      <div id="signature-tab-panel" role="tabpanel" aria-labelledby={`signature-tab-${source}`}>
        {source === "draw" && <DrawPad onChange={handleChange} />}
        {source === "type" && <TypePad placeholder={t(typePlaceholderKey)} onChange={handleChange} />}
        {source === "upload" && <UploadPad onChange={handleChange} />}
      </div>
    </Dialog>
  );
}
