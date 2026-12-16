import { describe, expect, it } from "vitest";
import { toEventCatalogEntryList } from "@editor/editor/shared/analytics/define-catalog";
import { eventCatalog } from "@editor/editor/shared/analytics/event-catalog";

/** Every source file that may send an event: the editor and the sdk, tests left out. */
const sourceByPath = {
  ...import.meta.glob<string>(["../../../editor/src/**/*.{ts,tsx}", "!**/*.test.{ts,tsx}", "!**/testing/**"], {
    query: "?raw",
    import: "default",
    eager: true,
  }),
  ...import.meta.glob<string>(["../**/*.{ts,tsx}", "!**/*.test.{ts,tsx}"], { query: "?raw", import: "default", eager: true }),
};
const sourceEntryList = Object.entries(sourceByPath);

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

it("reads the sources", () => {
  expect(sourceEntryList.length).toBeGreaterThan(50);
});

describe("every event in the catalog is sent somewhere", () => {
  it.each(toEventCatalogEntryList(eventCatalog))("$name", ({ name }) => {
    const call = new RegExp(`\\bnotifyHostAboutEvent\\(\\s*EDITOR_EVENTS\\.${escapeRegExp(name)}\\b`);

    expect(
      sourceEntryList.some(([, source]) => call.test(source)),
      `nothing calls notifyHostAboutEvent(EDITOR_EVENTS.${name}, …): send it where it happens or remove it from the catalog`,
    ).toBe(true);
  });
});

/**
 * A name written as a string compiles (it has the same type as the constant) but is not linked to the catalog:
 * find all references on the event would miss it. So the editor always writes `EDITOR_EVENTS.<subject>.<event>`.
 */
it("names every event with EDITOR_EVENTS, never with a string", () => {
  const stringCall = /\bnotifyHostAboutEvent\(\s*["'`]/g;
  const offenderList = sourceEntryList.flatMap(([path, source]) =>
    [...source.matchAll(stringCall)].map((match) => {
      const line = source.slice(0, match.index).split("\n").length;

      return `${path.replace(/^(\.\.\/)+/, "")}:${line}  ${source.split("\n")[line - 1]?.trim() ?? ""}`;
    }),
  );

  expect(offenderList, "write the event as notifyHostAboutEvent(EDITOR_EVENTS.<subject>.<event>, …), so it can be found from the catalog").toEqual([]);
});
