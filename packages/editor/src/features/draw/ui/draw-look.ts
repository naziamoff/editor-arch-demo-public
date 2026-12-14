import { PencilSimpleIcon } from "@phosphor-icons/react";
import type { ToolLook } from "@/shared/config/tool-look";

/** How the toolbar shows this tool unless a surface hands it a look of its own. */
export const DRAW_LOOK: ToolLook = {
  labelKey: "draw.toolLabel",
  descriptionKey: "draw.toolDescription",
  Icon: PencilSimpleIcon,
  color: "#00A143",
  shortcutKey: "D",
};
