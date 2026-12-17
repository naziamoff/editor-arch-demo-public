import { useApplyChange } from "@/entities/document/ui/use-apply-change";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { usePageIndex } from "@/entities/document/ui/use-page-index";
import { SignaturePlacementLayer } from "@/entities/signature/ui/SignaturePlacementLayer";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import { useScale } from "@/entities/viewport/ui/use-scale";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import type { PageLayerProps } from "@/shared/config/feature-definition";
import { useTranslations } from "@/shared/i18n/use-translations";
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
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const scale = useScale();
  const t = useTranslations("signSignature");

  if (!isActive || saved === null) return null;

  return (
    <SignaturePlacementLayer
      toPagePoint={toPagePoint}
      page={{ width: pageWidth, height: pageHeight }}
      scale={scale}
      drawing={saved.drawing}
      height={SIGNATURE_HEIGHT}
      cursorTip={t("cursorTip")}
      onPlace={(box) =>
        fireAndForget(
          () => commitSignature(
            { commitChange: applyChange, notifyHostAboutEvent },
            { pageId, box, drawing: saved.drawing },
            { pageIndex, source: saved.source },
          ),
        )
      }
    />
  );
}
