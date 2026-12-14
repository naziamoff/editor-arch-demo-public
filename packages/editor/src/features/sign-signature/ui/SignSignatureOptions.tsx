import { useEffect } from "react";
import { useToolActions } from "@/entities/tool/ui/use-tool-actions";
import { SavedSignaturePreview } from "@/entities/signature/ui/SavedSignaturePreview";
import { SignatureDialog } from "@/entities/signature/ui/SignatureDialog";
import { useText } from "@/shared/i18n/use-text";
import styles from "./SignSignatureOptions.module.scss";
import { useSavedSignature, useSavedSignatureStore } from "./use-saved-signature";

const SOURCE_LIST = ["draw", "type", "upload"] as const;

/**
 * The options bar of the signature tool: the saved signature and "Change". With nothing saved yet, opening the tool
 * opens the dialog; closing that dialog without a signature puts the tool down again.
 */
export function SignSignatureOptions() {
  const store = useSavedSignatureStore();
  const saved = useSavedSignature((state) => state.saved);
  const isDialogOpen = useSavedSignature((state) => state.isDialogOpen);
  const { deactivateTool } = useToolActions();
  const text = useText();

  useEffect(() => {
    if (store.getState().saved === null) store.getState().openDialog();
  }, [store]);

  const handleClose = () => {
    store.getState().closeDialog();

    if (store.getState().saved === null) deactivateTool();
  };

  return (
    <>
      {saved !== null && <SavedSignaturePreview drawing={saved.drawing} label={text("signSignature.saved")} />}
      <button type="button" className={styles.button} onClick={() => store.getState().openDialog()}>
        {text(saved === null ? "signSignature.create" : "signSignature.change")}
      </button>
      <SignatureDialog
        isOpen={isDialogOpen}
        titleKey="signature.dialogTitle"
        typePlaceholderKey="signature.typePlaceholder"
        sourceList={SOURCE_LIST}
        onUse={(result) => store.getState().save(result)}
        onClose={handleClose}
      />
    </>
  );
}
