import { addFieldsFeature } from "@/features/add-fields/ui/add-fields-feature";
import { addTextFeature } from "@/features/add-text/ui/add-text-feature";
import { deleteObjectFeature } from "@/features/delete-object/ui/delete-object-feature";
import { deletePagesFeature } from "@/features/delete-pages/ui/delete-pages-feature";
import { movePagesFeature } from "@/features/move-pages/ui/move-pages-feature";
import { detectFieldsFeature } from "@/features/detect-fields/ui/detect-fields-feature";
import { drawFeature } from "@/features/draw/ui/draw-feature";
import { editTextFeature } from "@/features/edit-text/ui/edit-text-feature";
import { fillFieldsFeature } from "@/features/fill-fields/ui/fill-fields-feature";
import { highlightAreaFeature } from "@/features/highlight/highlight-area/ui/highlight-area-feature";
import { highlightTextFeature } from "@/features/highlight/highlight-text/ui/highlight-text-feature";
import { historyFeature } from "@/features/history/ui/history-feature";
import { moveObjectFeature } from "@/features/move-object/ui/move-object-feature";
import { passwordFeature } from "@/features/password/ui/password-feature";
import { resizeObjectFeature } from "@/features/resize-object/ui/resize-object-feature";
import { rotateObjectFeature } from "@/features/rotate-object/ui/rotate-object-feature";
import { rotatePagesFeature } from "@/features/rotate-pages/ui/rotate-pages-feature";
import { shapesFeature } from "@/features/shapes/ui/shapes-feature";
import { signDateFeature } from "@/features/sign-date/ui/sign-date-feature";
import { signInitialsFeature } from "@/features/sign-initials/ui/sign-initials-feature";
import { signSignatureFeature } from "@/features/sign-signature/ui/sign-signature-feature";
import { zoomFeature } from "@/features/zoom/ui/zoom-feature";
import type { FeatureDefinition } from "@/shared/config/feature-definition";

export const desktopFeatureList = [
  historyFeature,
  addTextFeature,
  shapesFeature,
  drawFeature,
  // Before delete-object: a feature's bar items stand in this order, and Delete closes the bar.
  addFieldsFeature,
  fillFieldsFeature,
  detectFieldsFeature,
  passwordFeature,
  highlightTextFeature,
  highlightAreaFeature,
  editTextFeature,
  deleteObjectFeature,
  moveObjectFeature,
  resizeObjectFeature,
  rotateObjectFeature,
  signSignatureFeature,
  signInitialsFeature,
  signDateFeature,
  // Rotate before Delete in a page's bar and on its card.
  rotatePagesFeature,
  deletePagesFeature,
  movePagesFeature,
  zoomFeature,
] as const satisfies readonly FeatureDefinition[];
