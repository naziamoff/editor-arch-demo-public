import { EDIT_FUNCTIONAL, SIGN_FUNCTIONAL } from "@/entities/functional/config/functional-list";
import { addTextFeature } from "@/features/add-text/ui/add-text-feature";
import { ADD_TEXT_LOOK } from "@/features/add-text/ui/add-text-look";
import { drawFeature } from "@/features/draw/ui/draw-feature";
import { DRAW_LOOK } from "@/features/draw/ui/draw-look";
import { highlightAreaFeature } from "@/features/highlight/highlight-area/ui/highlight-area-feature";
import {
  HIGHLIGHT_AREA_MODE_LABEL_KEY,
  HIGHLIGHT_GROUP_ID,
  HIGHLIGHT_GROUP_LOOK,
  HIGHLIGHT_TEXT_MODE_LABEL_KEY,
} from "@/features/highlight/highlight-group/ui/highlight-group-look";
import { highlightTextFeature } from "@/features/highlight/highlight-text/ui/highlight-text-feature";
import { shapesFeature } from "@/features/shapes/ui/shapes-feature";
import { SHAPES_LOOK } from "@/features/shapes/ui/shapes-look";
import { signDateFeature } from "@/features/sign-date/ui/sign-date-feature";
import { SIGN_DATE_LOOK } from "@/features/sign-date/ui/sign-date-look";
import { signInitialsFeature } from "@/features/sign-initials/ui/sign-initials-feature";
import { SIGN_INITIALS_LOOK } from "@/features/sign-initials/ui/sign-initials-look";
import { signSignatureFeature } from "@/features/sign-signature/ui/sign-signature-feature";
import { SIGN_SIGNATURE_LOOK } from "@/features/sign-signature/ui/sign-signature-look";
import type { FunctionalEntry } from "@/shared/config/navigation";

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
        id: HIGHLIGHT_GROUP_ID,
        look: HIGHLIGHT_GROUP_LOOK,
        modeList: [
          { feature: highlightTextFeature, labelKey: HIGHLIGHT_TEXT_MODE_LABEL_KEY },
          { feature: highlightAreaFeature, labelKey: HIGHLIGHT_AREA_MODE_LABEL_KEY },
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
];
