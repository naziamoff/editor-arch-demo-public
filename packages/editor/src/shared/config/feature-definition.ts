import type { ComponentType, MouseEvent, ReactNode } from "react";
import type { ObjectFrame, ObjectId, PageId, PageObject, Point } from "@editor/document/model/primitive";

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

export interface ObjectInteractionOptions {
  pageId: PageId;
  objectId: ObjectId;
  position: Point;
  pageObject: PageObject;
  isSelected: boolean;
  onSelect?: () => void;
  onClick?: () => void;
}

/** The object as an interaction shows it before the core has it: drawn in its own box, e.g. while being resized. */
export interface ObjectPreview {
  pageObject: PageObject;
  frame: ObjectFrame;
}

export interface ObjectInteraction {
  onMouseDown?: (event: MouseEvent) => void;
  transform?: string;
  preview?: ObjectPreview;
  /** Drawn over the object's box, above every object of the page, e.g. resize handles. Takes the pointer only where it sets so. */
  overlay?: ReactNode;
}

export type UseObjectInteraction = (options: ObjectInteractionOptions) => ObjectInteraction;

/**
 * What a feature does, and nothing about where or how the editor shows it: the surface places the feature's tool
 * in its navigation and gives it a look (`shared/config/navigation.ts`). Declare a feature with
 * `satisfies FeatureDefinition` so the surface sees which slots it fills.
 */
export interface FeatureDefinition {
  id: string;
  /**
   * Makes the feature a tool: while it is active, its options bar shows under the toolbar. The feature id is the
   * tool id in the tool entity.
   */
  tool?: ToolBehaviour;
  /** A control of its own that the surface puts in a toolbar capsule: history, zoom. */
  ToolbarItem?: ComponentType;
  PageLayer?: ComponentType<PageLayerProps>;
  useObjectInteraction?: UseObjectInteraction;
  /**
   * Controls in the bar over the selected object, in feature order. Renders null for objects it has nothing for;
   * a leading `ToolbarDivider` is hidden when nothing stands before it.
   */
  ObjectBarItem?: ComponentType<ObjectBarItemProps>;
  /**
   * An action on whole pages: a button in the bar over the page grid, acting on the selected pages, and an icon on a
   * page's card, acting on that page. Only the bar's takes keyboard shortcuts.
   */
  PageAction?: ComponentType<PageActionProps>;
  /**
   * Moves whole pages to a new place in the document: the page grid calls it when pages are dragged or moved with
   * the keyboard. The grid owns the gesture and its motion; the feature owns the change.
   */
  usePageMove?: UsePageMove;
}

export interface ToolBehaviour {
  /** Settings shown in the options bar under the toolbar while the tool is active. */
  ToolOptions?: ComponentType;
  /**
   * What the tool shows in the panel at the right of the workspace while it is active: things to drag onto the page,
   * lists, settings. The panel's frame (its title, the button that closes it and turns the tool off) is the surface's.
   */
  ToolPanel?: ComponentType;
}

export interface ObjectBarItemProps {
  pageId: PageId;
  pageObject: PageObject;
}

export interface PageActionProps {
  /** The pages the action is for, in document order; never empty. */
  pageIdList: readonly PageId[];
  /** "bar": a labelled button over the grid, with its shortcut. "card": an icon on one page's card. */
  placement: "bar" | "card";
}

/**
 * Puts the pages together before `beforePageId`, or at the end when it is null. Resolves once the core took the new
 * order (or there was nothing to change), rejects when it refused.
 */
export type MovePages = (pageIdList: readonly PageId[], beforePageId: PageId | null) => Promise<void>;

export type UsePageMove = () => MovePages;

export interface PageActionEntry {
  id: string;
  PageAction: ComponentType<PageActionProps>;
}

export interface ObjectBarItemEntry {
  id: string;
  ObjectBarItem: ComponentType<ObjectBarItemProps>;
}

export interface PageLayerEntry {
  id: string;
  PageLayer: ComponentType<PageLayerProps>;
}

export interface ObjectInteractionEntry {
  id: string;
  useObjectInteraction: UseObjectInteraction;
}

export type EnabledFeatureMap = Partial<Record<string, boolean>>;

export interface SurfaceProps {
  enabledFeatureMap: EnabledFeatureMap;
}
