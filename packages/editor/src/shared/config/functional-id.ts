/**
 * A functional is a block of the editor's tools: the rail switches between them and the toolbar shows the tools of
 * the active one. Which tools a block holds, and in what order the blocks stand, is the surface's navigation.
 */
export type FunctionalId = "edit" | "sign" | "fields" | "organize" | "protect";

/** The block the editor opens in, until the surface's navigation says it has no such block. */
export const DEFAULT_FUNCTIONAL_ID: FunctionalId = "edit";
