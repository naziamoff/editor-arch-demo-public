import { CalendarBlankIcon } from "@phosphor-icons/react";
import type { ToolLook } from "@/shared/config/tool-look";
import type { TextKeyOf } from "@/shared/i18n/text-dictionary";
import { signDateTexts } from "../config/texts";

/** How the toolbar shows this tool unless a surface hands it a look of its own. */
export const SIGN_DATE_LOOK: ToolLook<TextKeyOf<typeof signDateTexts>> = {
  labelKey: "signDate.toolLabel",
  descriptionKey: "signDate.toolDescription",
  Icon: CalendarBlankIcon,
  color: "#FC4600",
  shortcutKey: "D",
};
