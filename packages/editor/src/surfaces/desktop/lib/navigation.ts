import { addFieldsFeature } from "@/features/add-fields/ui/add-fields-feature";
import { addTextFeature } from "@/features/add-text/ui/add-text-feature";
import { deletePagesFeature } from "@/features/delete-pages/ui/delete-pages-feature";
import { detectFieldsFeature } from "@/features/detect-fields/ui/detect-fields-feature";
import { drawFeature } from "@/features/draw/ui/draw-feature";
import { fillFieldsFeature } from "@/features/fill-fields/ui/fill-fields-feature";
import { highlightAreaFeature } from "@/features/highlight/highlight-area/ui/highlight-area-feature";
import { highlightTextFeature } from "@/features/highlight/highlight-text/ui/highlight-text-feature";
import { movePagesFeature } from "@/features/move-pages/ui/move-pages-feature";
import { rotatePagesFeature } from "@/features/rotate-pages/ui/rotate-pages-feature";
import { passwordFeature } from "@/features/password/ui/password-feature";
import { shapesFeature } from "@/features/shapes/ui/shapes-feature";
import { signDateFeature } from "@/features/sign-date/ui/sign-date-feature";
import { signInitialsFeature } from "@/features/sign-initials/ui/sign-initials-feature";
import { signSignatureFeature } from "@/features/sign-signature/ui/sign-signature-feature";
import { EDIT_FUNCTIONAL, FIELDS_FUNCTIONAL, ORGANIZE_FUNCTIONAL, PROTECT_FUNCTIONAL, SIGN_FUNCTIONAL } from "@/shared/config/functional";
import type { FunctionalEntry } from "@/shared/config/navigation";
import {
  ADD_FIELDS_LOOK,
  ADD_TEXT_LOOK,
  DETECT_FIELDS_LOOK,
  DRAW_LOOK,
  FILL_FIELDS_LOOK,
  HIGHLIGHT_LOOK,
  PASSWORD_LOOK,
  SHAPES_LOOK,
  SIGN_DATE_LOOK,
  SIGN_INITIALS_LOOK,
  SIGN_SIGNATURE_LOOK,
} from "@/shared/config/tool-look";

/** The rail's blocks in order, and the tools each puts in the toolbar, in order, with their looks. */
export const desktopNavigation: readonly FunctionalEntry[] = [
  {
    functional: EDIT_FUNCTIONAL,
    toolList: [
      { kind: "tool", feature: addTextFeature, look: ADD_TEXT_LOOK },
      { kind: "tool", feature: shapesFeature, look: SHAPES_LOOK },
      { kind: "tool", feature: drawFeature, look: DRAW_LOOK },
      {
        kind: "tool-group",
        id: "highlight",
        look: HIGHLIGHT_LOOK,
        modeList: [
          { feature: highlightTextFeature, labelKey: "highlight.textMode" },
          { feature: highlightAreaFeature, labelKey: "highlight.areaMode" },
        ],
      },
    ],
  },
  {
    functional: SIGN_FUNCTIONAL,
    toolList: [
      { kind: "tool", feature: signSignatureFeature, look: SIGN_SIGNATURE_LOOK },
      { kind: "tool", feature: signInitialsFeature, look: SIGN_INITIALS_LOOK },
      { kind: "tool", feature: signDateFeature, look: SIGN_DATE_LOOK },
    ],
  },
  {
    functional: FIELDS_FUNCTIONAL,
    toolList: [
      { kind: "tool", feature: fillFieldsFeature, look: FILL_FIELDS_LOOK },
      { kind: "tool", feature: detectFieldsFeature, look: DETECT_FIELDS_LOOK },
      { kind: "tool", feature: addFieldsFeature, look: ADD_FIELDS_LOOK },
    ],
  },
  {
    functional: ORGANIZE_FUNCTIONAL,
    toolList: [],
    pageActionList: [rotatePagesFeature, deletePagesFeature],
    pageMove: movePagesFeature,
  },
  {
    functional: PROTECT_FUNCTIONAL,
    toolList: [{ kind: "tool", feature: passwordFeature, look: PASSWORD_LOOK }],
  },
];
