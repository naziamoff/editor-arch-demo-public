import { useEffect } from "react";
import { SavedSignaturePreview } from "@/entities/signature/ui/SavedSignaturePreview";
import { SignatureDialog } from "@/entities/signature/ui/SignatureDialog";
import { useToolActions } from "@/entities/tool/ui/use-tool-actions";
import { useText } from "@/shared/i18n/use-text";
import { signInitialsTexts } from "../config/texts";
import { useSavedInitials, useSavedInitialsStore } from "./use-saved-initials";
import styles from "./SignInitialsOptions.module.scss";

// Initials are short: an uploaded scan of two letters is not worth a tab.
const SOURCE_LIST = ["draw", "type"] as const;

/**
 * The options bar of the initials tool: the saved initials, "On every page" and "Change". As with the signature,
 * opening the tool with nothing saved opens the dialog, and closing it empty puts the tool down.
 */
export function SignInitialsOptions() {
  const store = useSavedInitialsStore();
  const saved = useSavedInitials((state) => state.saved);
  const isDialogOpen = useSavedInitials((state) => state.isDialogOpen);
  const isAllPages = useSavedInitials((state) => state.isAllPages);
  const { deactivateTool } = useToolActions();
  const text = useText(signInitialsTexts);

  useEffect(() => {
    if (store.getState().saved === null) store.getState().openDialog();
  }, [store]);

  const handleClose = () => {
    store.getState().closeDialog();

    if (store.getState().saved === null) deactivateTool();
  };

  return (
    <>
      {saved !== null && <SavedSignaturePreview drawing={saved.drawing} label={text("signInitials.saved")} />}
      <button
        type="button"
        role="switch"
        aria-checked={isAllPages}
        className={styles.switch}
        onClick={() => store.getState().setAllPages(!isAllPages)}
      >
        <span className={styles.track} aria-hidden="true">
          <span className={styles.thumb} />
        </span>
        {text("signInitials.allPages")}
      </button>
      <button type="button" className={styles.button} onClick={() => store.getState().openDialog()}>
        {text(saved === null ? "signInitials.create" : "signInitials.change")}
      </button>
      <SignatureDialog
        isOpen={isDialogOpen}
        title={text("signInitials.dialogTitle")}
        typePlaceholder={text("signInitials.typePlaceholder")}
        sourceList={SOURCE_LIST}
        onUse={(result) => store.getState().save(result)}
        onClose={handleClose}
      />
    </>
  );
}
