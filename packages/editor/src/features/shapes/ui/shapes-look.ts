import type { ToolLook } from "@/shared/config/tool-look";
import { ShapesIcon } from "./ShapesIcon";

/** How the toolbar shows this tool unless a surface hands it a look of its own. */
export const SHAPES_LOOK: ToolLook = {
  labelKey: "shapes.toolLabel",
  descriptionKey: "shapes.toolDescription",
  Icon: ShapesIcon,
  color: "#FC4600",
  shortcutKey: "S",
};
