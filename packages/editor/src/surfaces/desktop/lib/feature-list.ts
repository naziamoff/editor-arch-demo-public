import { addTextFeature } from "@/features/add-text/ui/add-text-feature";
import { deleteObjectFeature } from "@/features/delete-object/ui/delete-object-feature";
import { drawFeature } from "@/features/draw/ui/draw-feature";
import { editTextFeature } from "@/features/edit-text/ui/edit-text-feature";
import { highlightAreaFeature } from "@/features/highlight/highlight-area/ui/highlight-area-feature";
import { highlightTextFeature } from "@/features/highlight/highlight-text/ui/highlight-text-feature";
import { historyFeature } from "@/features/history/ui/history-feature";
import { moveObjectFeature } from "@/features/move-object/ui/move-object-feature";
import { shapesFeature } from "@/features/shapes/ui/shapes-feature";
import { zoomFeature } from "@/features/zoom/ui/zoom-feature";
import type { FeatureDefinition } from "@/shared/config/feature-definition";

export const desktopFeatureList = [
  historyFeature,
  addTextFeature,
  shapesFeature,
  drawFeature,
  highlightTextFeature,
  highlightAreaFeature,
  editTextFeature,
  deleteObjectFeature,
  moveObjectFeature,
  zoomFeature,
] as const satisfies readonly FeatureDefinition[];
