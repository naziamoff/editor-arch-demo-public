import type { FeatureDefinition } from "@/shared/config/feature-definition";
import { AddFieldsLayer } from "./AddFieldsLayer";
import { AddFieldsPanel } from "./AddFieldsPanel";
import { FormFieldBarItem } from "./FormFieldBarItem";
import { ADD_FIELDS_TOOL_ID } from "./add-fields-tool-id";

export const addFieldsFeature = {
  id: ADD_FIELDS_TOOL_ID,
  tool: { ToolPanel: AddFieldsPanel },
  PageLayer: AddFieldsLayer,
  ObjectBarItem: FormFieldBarItem,
} satisfies FeatureDefinition;
