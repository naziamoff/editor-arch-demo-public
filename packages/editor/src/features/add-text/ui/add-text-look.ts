import { TextTIcon } from "@phosphor-icons/react";
import type { ToolLook } from "@/shared/config/tool-look";

/** How the toolbar shows this tool unless a surface hands it a look of its own. */
export const ADD_TEXT_LOOK: ToolLook = {
  labelKey: "addText.toolLabel",
  descriptionKey: "addText.toolDescription",
  Icon: TextTIcon,
  color: "#2F7BFF",
  shortcutKey: "T",
};
