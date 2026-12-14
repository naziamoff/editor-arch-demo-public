import type { PageObjectTypeRegistry } from "@/entities/page-object/ui/page-object-type";
import {
  highlightTypeLook,
  inkTypeLook,
  shapeTypeLook,
  textTypeLook,
} from "@/entities/page-object/ui/page-object-type-looks";
import { signatureTypeLook } from "@/entities/signature/ui/signature-type-look";

/** Marks are drawn first; text is above them so it stays clickable through a highlight or a filled box. */
const MARK_LAYER = 0;
const TEXT_LAYER = 1;

/**
 * Every object type the document can hold, with how the editor shows it. Each look comes from the slice that draws
 * the type; the layers are set here, because which type is above which is a question about all of them. It does
 * not depend on which features a surface turns on: a document with drawings shows them even where the draw tool is off.
 */
export const PAGE_OBJECT_TYPE_REGISTRY = {
  text: { ...textTypeLook, layer: TEXT_LAYER },
  highlight: { ...highlightTypeLook, layer: MARK_LAYER },
  shape: { ...shapeTypeLook, layer: MARK_LAYER },
  ink: { ...inkTypeLook, layer: MARK_LAYER },
  signature: { ...signatureTypeLook, layer: MARK_LAYER },
} satisfies PageObjectTypeRegistry;
