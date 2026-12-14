import { PencilSimpleLineIcon, SignatureIcon } from "@phosphor-icons/react";
import type { FunctionalDefinition } from "@/shared/config/functional";
import type { TextKeyOf } from "@/shared/i18n/text-dictionary";
import { EDIT_FUNCTIONAL_ID, SIGN_FUNCTIONAL_ID } from "./functional-id";
import { functionalTexts } from "./texts";

type FunctionalTextKey = TextKeyOf<typeof functionalTexts>;

/**
 * The blocks of tools the editor has. The entity owns them, as it owns which one is active; a surface's navigation
 * picks which blocks it shows and which tools each holds.
 */
export const EDIT_FUNCTIONAL: FunctionalDefinition<FunctionalTextKey> = {
  id: EDIT_FUNCTIONAL_ID,
  labelKey: "functional.edit.label",
  descriptionKey: "functional.edit.description",
  Icon: PencilSimpleLineIcon,
  color: "#774FFF",
  ink: "#6440F0",
};

export const SIGN_FUNCTIONAL: FunctionalDefinition<FunctionalTextKey> = {
  id: SIGN_FUNCTIONAL_ID,
  labelKey: "functional.sign.label",
  descriptionKey: "functional.sign.description",
  Icon: SignatureIcon,
  color: "#4C70E6",
  ink: "#3555D1",
  hint: { titleKey: "functional.sign.hintTitle", textKey: "functional.sign.hint" },
};
