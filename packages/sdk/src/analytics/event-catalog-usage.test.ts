import { describe, expect, it } from "vitest";
import { eventCatalog } from "@editor/editor/app/config/event-catalog";
import { toEventCatalogEntryList } from "@editor/editor/shared/analytics/define-catalog";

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
    const call = new RegExp(`\\btrack\\(\\s*(?:EDITOR_)?EVENTS\\.${escapeRegExp(name)}\\b`);

    expect(
      sourceEntryList.some(([, source]) => call.test(source)),
      `nothing calls track(EVENTS.${name}, …): send it where it happens or remove it from the catalog`,
    ).toBe(true);
  });
});

/**
 * A name written as a string compiles (it has the same type as the constant) but is not linked to the catalog:
 * find all references on the event would miss it. So a slice always writes its `EVENTS.<subject>.<event>`, and the
 * sdk `EDITOR_EVENTS.<subject>.<event>`.
 */
it("names every event with EVENTS, never with a string", () => {
  const stringCall = /\btrack\(\s*["'`]/g;
  const offenderList = sourceEntryList.flatMap(([path, source]) =>
    [...source.matchAll(stringCall)].map((match) => {
      const line = source.slice(0, match.index).split("\n").length;

      return `${path.replace(/^(\.\.\/)+/, "")}:${line}  ${source.split("\n")[line - 1]?.trim() ?? ""}`;
    }),
  );

  expect(offenderList, "write the event as track(EVENTS.<subject>.<event>, …), so it can be found from the catalog").toEqual([]);
});
