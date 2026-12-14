import { expect, it } from "vitest";
import { toEventCatalogEntryList, type CatalogSpec } from "@/shared/analytics/define-catalog";
import { eventCatalog } from "./event-catalog";

/** Every slice's events, found by their file name: no list to keep in step by hand. */
const eventModuleByPath = import.meta.glob<Record<string, unknown>>("../../**/config/events.ts", { eager: true });
const eventModuleEntryList = Object.entries(eventModuleByPath);
const mergedNameSet = new Set(toEventCatalogEntryList(eventCatalog).map((entry) => entry.name));

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** A catalog, as opposed to the `EVENTS` names next to it: subject → event → spec with `when`. */
function isCatalog(value: unknown): value is CatalogSpec {
  return (
    isRecord(value) &&
    Object.values(value).every(
      (specMap) => isRecord(specMap) && Object.values(specMap).every((spec) => isRecord(spec) && typeof spec.when === "string"),
    )
  );
}

it("finds the slices' events", () => {
  expect(eventModuleEntryList.length).toBeGreaterThan(10);
});

it.each(eventModuleEntryList)("merges every event of %s", (path, eventModule) => {
  const catalogList = Object.values(eventModule).filter(isCatalog);

  expect(catalogList.length, `${path} declares no catalog`).toBeGreaterThan(0);

  for (const { name } of catalogList.flatMap(toEventCatalogEntryList)) {
    expect(mergedNameSet.has(name), `${name} from ${path} is not in the app's eventCatalog`).toBe(true);
  }
});
