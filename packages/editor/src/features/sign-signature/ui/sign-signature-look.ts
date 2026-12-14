import { SignatureIcon } from "@phosphor-icons/react";
import type { ToolLook } from "@/shared/config/tool-look";
import type { TextKeyOf } from "@/shared/i18n/text-dictionary";
import { signSignatureTexts } from "../config/texts";

/** How the toolbar shows this tool unless a surface hands it a look of its own. */
export const SIGN_SIGNATURE_LOOK: ToolLook<TextKeyOf<typeof signSignatureTexts>> = {
  labelKey: "signSignature.toolLabel",
  descriptionKey: "signSignature.toolDescription",
  Icon: SignatureIcon,
  color: "#2F7BFF",
  shortcutKey: "S",
};
