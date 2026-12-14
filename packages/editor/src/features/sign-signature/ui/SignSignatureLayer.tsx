import { useApplyChange } from "@/entities/document/ui/use-apply-change";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { usePageIndex } from "@/entities/document/ui/use-page-index";
import { SignaturePlacementLayer } from "@/entities/signature/ui/SignaturePlacementLayer";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import { useScale } from "@/entities/viewport/ui/use-scale";
import { useTrack } from "@/shared/analytics/AnalyticsProvider";
import type { PageLayerProps } from "@/shared/config/feature-definition";
import { useText } from "@/shared/i18n/use-text";
import { signSignatureEvents } from "../config/events";
import { signSignatureTexts } from "../config/texts";
import { commitSignature, SIGNATURE_HEIGHT } from "../model/commit-signature";
import { SIGN_SIGNATURE_TOOL_ID } from "./sign-signature-tool-id";
import { useSavedSignature } from "./use-saved-signature";

/** While the signature tool is active and a signature is saved: it follows the pointer, a click places it. */
export function SignSignatureLayer({ pageId, toPagePoint }: PageLayerProps) {
  const isActive = useIsToolActive(SIGN_SIGNATURE_TOOL_ID);
  const saved = useSavedSignature((state) => state.saved);
  const pageWidth = useDocumentValue((snapshot) => snapshot.pageById[pageId]?.width ?? 0);
  const pageHeight = useDocumentValue((snapshot) => snapshot.pageById[pageId]?.height ?? 0);
  const applyChange = useApplyChange();
  const pageIndex = usePageIndex(pageId);
  const track = useTrack(signSignatureEvents);
  const scale = useScale();
  const text = useText(signSignatureTexts);

  if (!isActive || saved === null) return null;

  return (
    <SignaturePlacementLayer
      toPagePoint={toPagePoint}
      page={{ width: pageWidth, height: pageHeight }}
      scale={scale}
      drawing={saved.drawing}
      height={SIGNATURE_HEIGHT}
      cursorTip={text("signSignature.cursorTip")}
      onPlace={(box) =>
        void commitSignature({ commitChange: applyChange, track }, { pageId, box, drawing: saved.drawing }, { pageIndex, source: saved.source })
      }
    />
  );
}
