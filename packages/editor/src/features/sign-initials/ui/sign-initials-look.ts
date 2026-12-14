import { TextAaIcon } from "@phosphor-icons/react";
import type { ToolLook } from "@/shared/config/tool-look";
import type { TextKeyOf } from "@/shared/i18n/text-dictionary";
import { signInitialsTexts } from "../config/texts";

/** How the toolbar shows this tool unless a surface hands it a look of its own. */
export const SIGN_INITIALS_LOOK: ToolLook<TextKeyOf<typeof signInitialsTexts>> = {
  labelKey: "signInitials.toolLabel",
  descriptionKey: "signInitials.toolDescription",
  Icon: TextAaIcon,
  color: "#774FFF",
  shortcutKey: "I",
};
