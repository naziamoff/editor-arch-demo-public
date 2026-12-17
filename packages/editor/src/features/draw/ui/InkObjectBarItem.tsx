import { useTranslations } from "use-intl";
import type { InkPatch } from "@editor/document/model/primitive";
import { ColorField } from "@editor/ui-kit/ColorField";
import { useSubmitChange } from "@/entities/document/ui/use-submit-change";
import { useNotifyHostAboutEvent } from "@/shared/events/HostEventsProvider";
import { useFireAndForget } from "@/shared/error-reporting/use-fire-and-forget";
import type { ObjectBarItemProps } from "@/shared/config/feature-definition";
import { useColorPickerText } from "@/shared/ui/use-color-picker-text";
import { restyleInk } from "../model/commit-ink";
import { InkSizeControls } from "./InkStyleControls";

/** The selected drawing's colour, thickness and opacity: each change is one undo step. The brush stays. */
export function InkObjectBarItem({ pageId, pageObject }: ObjectBarItemProps) {
  const submitChange = useSubmitChange();
  const notifyHostAboutEvent = useNotifyHostAboutEvent();
  const fireAndForget = useFireAndForget();
  const pickerText = useColorPickerText();
  const t = useTranslations("draw");

  if (pageObject.type !== "ink") {
    return null;
  }

  const restyle = (patch: InkPatch) =>
    fireAndForget(() =>
      restyleInk({ commitChange: submitChange, notifyHostAboutEvent }, { pageId, objectId: pageObject.id, patch }),
    );

  return (
    <>
      <ColorField
        label={t("color")}
        color={pageObject.color}
        text={pickerText}
        onChange={(color) => color !== null && restyle({ color })}
      />
      <InkSizeControls style={pageObject} hasOpacity={pageObject.brush !== "highlighter"} onChange={restyle} />
    </>
  );
}
