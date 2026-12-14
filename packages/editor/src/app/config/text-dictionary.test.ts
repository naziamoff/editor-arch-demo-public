import { expect, it } from "vitest";
import { TEXT_DICTIONARY, TEXT_FRAGMENT_LIST } from "./text-dictionary";

/** Every slice's texts, found by their file name: no list to keep in step by hand. */
const textModuleByPath = import.meta.glob<Record<string, unknown>>("../../**/config/texts.ts", { eager: true });
const textModuleEntryList = Object.entries(textModuleByPath);
const mergedFragmentList: readonly unknown[] = TEXT_FRAGMENT_LIST;

it("finds the slices' texts", () => {
  expect(textModuleEntryList.length).toBeGreaterThan(10);
});

it.each(textModuleEntryList)("merges the texts of %s", (path, textModule) => {
  for (const [name, fragment] of Object.entries(textModule)) {
    expect(mergedFragmentList.includes(fragment), `${name} from ${path} is not in TEXT_FRAGMENT_LIST`).toBe(true);
  }
});

it("has the same keys in every locale", () => {
  expect(Object.keys(TEXT_DICTIONARY.en).sort()).toEqual(Object.keys(TEXT_DICTIONARY.uk).sort());
});
