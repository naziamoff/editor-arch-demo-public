import type { ComponentType, MouseEvent } from "react";
import type { ObjectId, PageId, PageObject, Point } from "@editor/document/model/primitive";
import type { TextKey } from "../i18n/text-dictionary";
import type { ToolGroupId, ToolIcon } from "./tool-group";

export interface PagePoint {
  x: number;
  y: number;
}

export interface ClientPoint {
  clientX: number;
  clientY: number;
}

export interface PageLayerProps {
  pageId: string;
  toPagePoint(clientPoint: ClientPoint): PagePoint;
}

export type ToolbarGroupId = "history" | "tools" | "selection" | "view";

export interface ObjectInteractionOptions {
  pageId: PageId;
  objectId: ObjectId;
  position: Point;
  onSelect?: () => void;
  onClick?: () => void;
}

export interface ObjectInteraction {
  onMouseDown?: (event: MouseEvent) => void;
  transform?: string;
}

export type UseObjectInteraction = (options: ObjectInteractionOptions) => ObjectInteraction;

export interface FeatureDefinition {
  id: string;
  toolbarGroup?: ToolbarGroupId;
  ToolbarItem?: ComponentType;
  /**
   * Makes the feature a tool of its own: the toolbar draws its button and, while it is active, its options bar.
   * Needs `toolbarGroup`. The feature id is the tool id in the tool entity.
   */
  tool?: ToolDefinition;
  /**
   * Makes the feature one mode of a tool group: the toolbar shows a single group button,
   * and the modes of all enabled features of that group appear under it. Needs `toolbarGroup` and `toolMode`.
   */
  toolGroup?: ToolGroupId;
  toolMode?: ToolModeDefinition;
  PageLayer?: ComponentType<PageLayerProps>;
  useObjectInteraction?: UseObjectInteraction;
  /**
   * Controls in the bar over the selected object, in feature order. Renders null for objects it has nothing for;
   * a leading `ToolbarDivider` is hidden when nothing stands before it.
   */
  ObjectBarItem?: ComponentType<ObjectBarItemProps>;
}

export interface ObjectBarItemProps {
  pageId: PageId;
  pageObject: PageObject;
}

export interface ObjectBarItemEntry {
  id: string;
  ObjectBarItem: ComponentType<ObjectBarItemProps>;
}

export interface ToolDefinition {
  labelKey: TextKey;
  /** Second line of the tooltip: what the tool does. */
  descriptionKey: TextKey;
  Icon: ToolIcon;
  /** Tint of the icon's duotone shade. */
  color: string;
  /** Shown in the tooltip. */
  shortcutKey?: string;
  /** Settings shown in the options bar under the toolbar while the tool is active. */
  ToolOptions?: ComponentType;
}

export interface ToolModeDefinition {
  labelKey: TextKey;
  /** Settings shown next to the mode switch while this mode is the active tool. */
  ToolOptions?: ComponentType;
}

export interface PageLayerEntry {
  id: string;
  PageLayer: ComponentType<PageLayerProps>;
}

export interface ToolbarFeatureItemEntry {
  kind: "feature";
  id: string;
  ToolbarItem: ComponentType;
}

export interface ToolModeEntry extends ToolModeDefinition {
  /** The feature id, which is also the tool id in the tool entity. */
  id: string;
}

export interface ToolbarToolGroupItemEntry {
  kind: "tool-group";
  id: ToolGroupId;
  modeList: ToolModeEntry[];
}

export interface ToolbarToolItemEntry {
  kind: "tool";
  /** The feature id, which is also the tool id in the tool entity. */
  id: string;
  tool: ToolDefinition;
}

export type ToolbarItemEntry = ToolbarFeatureItemEntry | ToolbarToolItemEntry | ToolbarToolGroupItemEntry;

export interface ToolbarGroupEntry {
  id: ToolbarGroupId;
  itemList: ToolbarItemEntry[];
}

export interface ObjectInteractionEntry {
  id: string;
  useObjectInteraction: UseObjectInteraction;
}

export type EnabledFeatureMap = Partial<Record<string, boolean>>;

export interface SurfaceProps {
  enabledFeatureMap: EnabledFeatureMap;
}
