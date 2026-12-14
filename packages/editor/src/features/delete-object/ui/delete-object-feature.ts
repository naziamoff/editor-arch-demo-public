import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { DeleteObjectBarItem } from "./DeleteObjectBarItem";

export const deleteObjectFeature = {
  id: "delete-object",
  ObjectBarItem: DeleteObjectBarItem,
} satisfies FeatureDefinition;
