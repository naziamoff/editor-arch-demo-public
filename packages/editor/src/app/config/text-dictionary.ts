import { functionalTexts } from "@/entities/functional/config/texts";
import { signatureTexts } from "@/entities/signature/config/texts";
import { toolPresetTexts } from "@/entities/tool-preset/config/texts";
import { addTextTexts } from "@/features/add-text/config/texts";
import { deleteObjectTexts } from "@/features/delete-object/config/texts";
import { drawTexts } from "@/features/draw/config/texts";
import { editTextTexts } from "@/features/edit-text/config/texts";
import { highlightGroupTexts } from "@/features/highlight/highlight-group/config/texts";
import { historyTexts } from "@/features/history/config/texts";
import { shapesTexts } from "@/features/shapes/config/texts";
import { signDateTexts } from "@/features/sign-date/config/texts";
import { signInitialsTexts } from "@/features/sign-initials/config/texts";
import { signSignatureTexts } from "@/features/sign-signature/config/texts";
import { zoomTexts } from "@/features/zoom/config/texts";
import { sharedTexts } from "@/shared/config/texts";
import { mergeTexts } from "@/shared/i18n/text-dictionary";
import { functionalRailTexts } from "@/widgets/functional-rail/config/texts";
import { thumbnailsTexts } from "@/widgets/thumbnails/config/texts";
import { toolbarTexts } from "@/widgets/toolbar/config/texts";

/**
 * The editor's dictionary: every slice's texts, merged. A slice that shows words adds its `config/texts.ts` here;
 * `text-dictionary.test.ts` finds every such file by itself and fails if one is missing.
 */
export const TEXT_FRAGMENT_LIST = [
  sharedTexts,
  functionalTexts,
  signatureTexts,
  toolPresetTexts,
  addTextTexts,
  deleteObjectTexts,
  drawTexts,
  editTextTexts,
  highlightGroupTexts,
  historyTexts,
  shapesTexts,
  signDateTexts,
  signInitialsTexts,
  signSignatureTexts,
  zoomTexts,
  functionalRailTexts,
  thumbnailsTexts,
  toolbarTexts,
] as const;

export const TEXT_DICTIONARY = mergeTexts(TEXT_FRAGMENT_LIST);
