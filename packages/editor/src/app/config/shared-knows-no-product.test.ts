import { expect, it } from "vitest";
import { EDIT_FUNCTIONAL_ID, SIGN_FUNCTIONAL_ID } from "@/entities/functional/config/functional-id";
import { toEventCatalogEntryList } from "@/shared/analytics/define-catalog";
import { sharedTexts } from "@/shared/config/texts";
import { desktopFeatureList } from "@/surfaces/desktop/lib/feature-list";
import { mobileFeatureList } from "@/surfaces/mobile/lib/feature-list";
import { eventCatalog } from "./event-catalog";
import { PAGE_OBJECT_TYPE_REGISTRY } from "./page-object-type-registry";
import { TEXT_FRAGMENT_LIST } from "./text-dictionary";

/**
 * Shared is what knows nothing about the product: a file there that names a feature, an object type, a block of
 * tools, a text key or an event of some slice would have to change when that slice does, so it belongs to the slice.
 * The names are read from the app's own lists, so a new feature, type, text or event is checked without editing
 * this test.
 */
const sharedSourceByPath = import.meta.glob<string>(["../../shared/**/*.{ts,tsx}", "!**/*.test.{ts,tsx}", "!**/testing/**"], {
  query: "?raw",
  import: "default",
  eager: true,
});
const sharedSourceEntryList = Object.entries(sharedSourceByPath);

const productNameList = [
  ...new Set([
    ...[...desktopFeatureList, ...mobileFeatureList].map((feature) => feature.id),
    ...Object.keys(PAGE_OBJECT_TYPE_REGISTRY),
    EDIT_FUNCTIONAL_ID,
    SIGN_FUNCTIONAL_ID,
    ...toEventCatalogEntryList(eventCatalog).map((entry) => entry.name),
    ...TEXT_FRAGMENT_LIST.filter((fragment) => fragment !== sharedTexts).flatMap((fragment) => Object.keys(fragment.uk)),
  ]),
];

it("reads the shared sources", () => {
  expect(sharedSourceEntryList.length).toBeGreaterThan(10);
});

it.each(sharedSourceEntryList)("%s names nothing of the product", (_path, source) => {
  const namedList = productNameList.filter((name) => source.includes(`"${name}"`) || source.includes(`'${name}'`));

  expect(namedList, "move what names these to the slice that owns them; shared keeps only the mechanism").toEqual([]);
});
