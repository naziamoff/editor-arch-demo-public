import { PencilSimpleIcon } from "@phosphor-icons/react";
import type { ToolLook } from "@/shared/config/tool-look";
import type { TextKeyOf } from "@/shared/i18n/text-dictionary";
import { drawTexts } from "../config/texts";

/** How the toolbar shows this tool unless a surface hands it a look of its own. */
export const DRAW_LOOK: ToolLook<TextKeyOf<typeof drawTexts>> = {
  labelKey: "draw.toolLabel",
  descriptionKey: "draw.toolDescription",
  Icon: PencilSimpleIcon,
  color: "#00A143",
  shortcutKey: "D",
};
