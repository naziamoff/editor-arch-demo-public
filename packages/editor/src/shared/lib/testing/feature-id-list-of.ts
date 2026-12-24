import type { FunctionalEntry } from "../../config/navigation";

/** Every feature a navigation places, in order: for tests that check a surface's navigation against its features. */
export function featureIdListOf(functionalList: readonly FunctionalEntry[]): string[] {
  return functionalList.flatMap(({ toolList, pageActionList = [], pageMove }) => [
    ...toolList.flatMap((tool) => (tool.kind === "tool" ? [tool.feature.id] : tool.modeList.map((mode) => mode.feature.id))),
    ...pageActionList.map((feature) => feature.id),
    ...(pageMove === undefined ? [] : [pageMove.id]),
  ]);
}
