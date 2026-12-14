import { TextAaIcon } from "@phosphor-icons/react";
import type { ToolLook } from "@/shared/config/tool-look";

/** How the toolbar shows this tool unless a surface hands it a look of its own. */
export const SIGN_INITIALS_LOOK: ToolLook = {
  labelKey: "signInitials.toolLabel",
  descriptionKey: "signInitials.toolDescription",
  Icon: TextAaIcon,
  color: "#774FFF",
  shortcutKey: "I",
};
