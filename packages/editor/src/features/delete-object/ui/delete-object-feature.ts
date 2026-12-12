import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { DeleteObjectBarItem } from "./DeleteObjectBarItem";

export const deleteObjectFeature: FeatureDefinition = {
  id: "delete-object",
  ObjectBarItem: DeleteObjectBarItem,
};
