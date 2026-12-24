import { useTranslations } from "use-intl";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { useDocumentValue } from "@/entities/document/ui/use-document-value";
import { usePageIndex } from "@/entities/document/ui/use-page-index";
import { usePageTurn } from "@/entities/document/ui/use-page-turn";
import { useReadPageSizeList } from "@/entities/document/ui/use-read-page-size-list";
import type { PlacedBox } from "@/entities/signature/model/place-signature";
import { SignaturePlacementLayer } from "@/entities/signature/ui/SignaturePlacementLayer";
import { useIsToolActive } from "@/entities/tool/ui/use-is-tool-active";
import { useScale } from "@/entities/viewport/ui/use-scale";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import type { PageLayerProps } from "@/shared/config/feature-definition";
import { commitInitials, INITIALS_HEIGHT } from "../model/commit-initials";
import { placeOnEveryPage } from "../model/place-on-every-page";
import { SIGN_INITIALS_TOOL_ID } from "./sign-initials-tool-id";
import { useSavedInitials } from "./use-saved-initials";

/** While the initials tool is active and initials are saved: they follow the pointer, a click places them here or everywhere. */
export function SignInitialsLayer({ pageId, toPagePoint }: PageLayerProps) {
  const isActive = useIsToolActive(SIGN_INITIALS_TOOL_ID);
  const saved = useSavedInitials((state) => state.saved);
  const isAllPages = useSavedInitials((state) => state.isAllPages);
  const pageWidth = useDocumentValue((snapshot) => snapshot.pageById[pageId]?.width ?? 0);
  const pageHeight = useDocumentValue((snapshot) => snapshot.pageById[pageId]?.height ?? 0);
  const pageTurn = usePageTurn(pageId);
  const readPageSizeList = useReadPageSizeList();
  const submitChange = useSubmitChange();
  const pageIndex = usePageIndex(pageId);
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const scale = useScale();
  const t = useTranslations("signInitials");

  if (!isActive || saved === null) return null;

  const page = { width: pageWidth, height: pageHeight, turn: pageTurn };

  const handlePlace = (box: PlacedBox) => {
    const drawing = saved.drawing;
    let placementList = [{ pageId, box }];

    if (isAllPages) placementList = placeOnEveryPage(drawing, { box, page }, INITIALS_HEIGHT, readPageSizeList());

    fireAndForget(
      () => commitInitials({ commitChange: submitChange, notifyHostAboutEvent }, { placementList, drawing }, { pageIndex, allPages: isAllPages }),
    );
  };

  return (
    <SignaturePlacementLayer
      toPagePoint={toPagePoint}
      page={page}
      scale={scale}
      drawing={saved.drawing}
      height={INITIALS_HEIGHT}
      cursorTip={t(isAllPages ? "cursorTipAllPages" : "cursorTip")}
      onPlace={handlePlace}
    />
  );
}
