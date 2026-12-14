import { useCallback, useState } from "react";
import { Dialog } from "@editor/ui-kit/Dialog";
import type { TextKeyOf } from "@/shared/i18n/text-dictionary";
import { useText } from "@/shared/i18n/use-text";
import { signatureTexts } from "../config/texts";
import type { SignatureResult, SignatureSource } from "../model/signature-result";
import { DrawPad } from "./DrawPad";
import { TypePad } from "./TypePad";
import { UploadPad } from "./UploadPad";
import styles from "./SignatureDialog.module.scss";

const TAB_LABEL_KEY: Record<SignatureSource, TextKeyOf<typeof signatureTexts>> = {
  draw: "signature.tab.draw",
  type: "signature.tab.type",
  upload: "signature.tab.upload",
};

interface SignatureDialogProps {
  isOpen: boolean;
  /** In the caller's words: "Your signature", "Your initials". */
  title: string;
  /** Shown in the typed styles until something is typed: a name, or initials. */
  typePlaceholder: string;
  /** The ways to make it, in tab order. */
  sourceList: readonly SignatureSource[];
  onUse: (result: SignatureResult) => void;
  onClose: () => void;
}

/**
 * Makes a signature: draw it, type it in a handwriting style, or upload a picture of it. Every way gives vectors,
 * cropped to the ink; "Use" hands them over.
 */
export function SignatureDialog({ isOpen, title, typePlaceholder, sourceList, onUse, onClose }: SignatureDialogProps) {
  const text = useText(signatureTexts);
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
      title={title}
      closeLabel={text("signature.close")}
      onClose={onClose}
      footer={
        <>
          <button type="button" className={styles.secondaryButton} onClick={onClose}>
            {text("signature.cancel")}
          </button>
          <button
            type="button"
            className={styles.primaryButton}
            disabled={result === null}
            onClick={() => result !== null && onUse(result)}
          >
            {text("signature.use")}
          </button>
        </>
      }
    >
      <div className={styles.tabs} role="tablist" aria-label={text("signature.tabsLabel")}>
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
            {text(TAB_LABEL_KEY[tab])}
          </button>
        ))}
      </div>
      <div id="signature-tab-panel" role="tabpanel" aria-labelledby={`signature-tab-${source}`}>
        {source === "draw" && <DrawPad onChange={handleChange} />}
        {source === "type" && <TypePad placeholder={typePlaceholder} onChange={handleChange} />}
        {source === "upload" && <UploadPad onChange={handleChange} />}
      </div>
    </Dialog>
  );
}
