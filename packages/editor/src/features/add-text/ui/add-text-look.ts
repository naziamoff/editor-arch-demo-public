import { TextTIcon } from "@phosphor-icons/react";
import type { ToolLook } from "@/shared/config/tool-look";
import type { TextKeyOf } from "@/shared/i18n/text-dictionary";
import { addTextTexts } from "../config/texts";

/** How the toolbar shows this tool unless a surface hands it a look of its own. */
export const ADD_TEXT_LOOK: ToolLook<TextKeyOf<typeof addTextTexts>> = {
  labelKey: "addText.toolLabel",
  descriptionKey: "addText.toolDescription",
  Icon: TextTIcon,
  color: "#2F7BFF",
  shortcutKey: "T",
};
