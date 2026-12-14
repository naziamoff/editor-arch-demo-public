import { SignatureIcon } from "@phosphor-icons/react";
import type { ToolLook } from "@/shared/config/tool-look";

/** How the toolbar shows this tool unless a surface hands it a look of its own. */
export const SIGN_SIGNATURE_LOOK: ToolLook = {
  labelKey: "signSignature.toolLabel",
  descriptionKey: "signSignature.toolDescription",
  Icon: SignatureIcon,
  color: "#2F7BFF",
  shortcutKey: "S",
};
