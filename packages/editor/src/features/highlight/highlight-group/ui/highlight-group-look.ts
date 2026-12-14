import { HighlighterIcon } from "@phosphor-icons/react";
import type { ToolGroupLook } from "@/shared/config/tool-look";
import type { TextKey } from "@/shared/i18n/text-dictionary";

/**
 * Highlight text and highlight area are two modes behind one toolbar button. The group folder itself holds no code,
 * so the button's look and the modes' names live in this slice of the group; surfaces put them in their navigation.
 */
export const HIGHLIGHT_GROUP_ID = "highlight";

export const HIGHLIGHT_GROUP_LOOK: ToolGroupLook = {
  labelKey: "highlight.toolLabel",
  descriptionKey: "highlight.toolDescription",
  modeLabelKey: "highlight.modeLabel",
  Icon: HighlighterIcon,
  color: "#F5B800",
  shortcutKey: "U",
};

export const HIGHLIGHT_TEXT_MODE_LABEL_KEY: TextKey = "highlight.textMode";

export const HIGHLIGHT_AREA_MODE_LABEL_KEY: TextKey = "highlight.areaMode";
