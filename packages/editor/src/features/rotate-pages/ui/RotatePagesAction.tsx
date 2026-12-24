import { ArrowClockwiseIcon } from "@phosphor-icons/react";
import { useCallback } from "react";
import { useTranslations } from "use-intl";
import { ToolbarButton } from "@editor/ui-kit/ToolbarButton";
import { useReadDocumentSnapshot } from "@/entities/document/ui/use-read-document-snapshot";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import type { PageActionProps } from "@/shared/config/feature-definition";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { usePlainKeyShortcut } from "@/shared/hooks/use-plain-key-shortcut";
import { rotatePages } from "../model/rotate-pages";

/** Turns the pages a quarter turn clockwise. In the bar, R does the same. */
export function RotatePagesAction({ pageIdList, placement }: PageActionProps) {
  const submitChange = useSubmitChange();
  const readSnapshot = useReadDocumentSnapshot();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const t = useTranslations("rotatePages");

  const rotate = useCallback(() => {
    fireAndForget(() => rotatePages({ commitChange: submitChange, notifyHostAboutEvent, readSnapshot }, pageIdList));
  }, [fireAndForget, submitChange, notifyHostAboutEvent, readSnapshot, pageIdList]);

  usePlainKeyShortcut(["r", "R"], rotate, placement === "bar");

  return placement === "bar" ? (
    <ToolbarButton label={t("label")} icon={<ArrowClockwiseIcon />} shortcut="R" description={t("description")} onClick={rotate} />
  ) : (
    <ToolbarButton ariaLabel={t("pageLabel")} icon={<ArrowClockwiseIcon />} onClick={rotate} />
  );
}
