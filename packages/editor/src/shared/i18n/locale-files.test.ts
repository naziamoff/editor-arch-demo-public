import { readdirSync, readFileSync } from "node:fs";
import { isStructurallySame, parse, type MessageFormatElement } from "@formatjs/icu-messageformat-parser";
import { describe, expect, it } from "vitest";
import { DEFAULT_LOCALE, EDITOR_LOCALE_LIST } from "./locales";

/**
 * What a translation must be to reach the user as written: Crowdin brings the files, and these tests run on the PR
 * it opens. A text that breaks one of them would otherwise fall back to English in production.
 */

const LOCALES_DIR = new URL("./locales/", import.meta.url);

const fileLocaleList = readdirSync(LOCALES_DIR)
  .filter((name) => name.endsWith(".json"))
  .map((name) => name.slice(0, -".json".length))
  .sort();

/** Every leaf of a locale file by its dotted path: a text, or whatever else a broken file holds there. */
function leavesOf(locale: string): Map<string, unknown> {
  const leafByPath = new Map<string, unknown>();
  const walk = (node: unknown, path: string) => {
    if (typeof node === "object" && node !== null && !Array.isArray(node)) {
      for (const [key, child] of Object.entries(node)) walk(child, path === "" ? key : `${path}.${key}`);
    } else {
      leafByPath.set(path, node);
    }
  };

  walk(JSON.parse(readFileSync(new URL(`${locale}.json`, LOCALES_DIR), "utf8")), "");

  return leafByPath;
}

function parseOrNull(text: string): MessageFormatElement[] | null {
  try {
    return parse(text);
  } catch {
    return null;
  }
}

const sourceTextByPath = leavesOf(DEFAULT_LOCALE);

it("speaks exactly the languages it has files for", () => {
  expect([...EDITOR_LOCALE_LIST].sort()).toEqual(fileLocaleList);
});

describe.each(fileLocaleList)("%s.json", (locale) => {
  const leafByPath = leavesOf(locale);

  it("holds only texts, each valid ICU", () => {
    const brokenList = [...leafByPath]
      .filter(([, leaf]) => typeof leaf !== "string" || parseOrNull(leaf) === null)
      .map(([path, leaf]) => `${path}: ${JSON.stringify(leaf)}`);

    expect(brokenList).toEqual([]);
  });

  it.skipIf(locale === DEFAULT_LOCALE)("has only the keys of the English texts", () => {
    expect([...leafByPath.keys()].filter((path) => !sourceTextByPath.has(path))).toEqual([]);
  });

  it.skipIf(locale === DEFAULT_LOCALE)("needs the same values and tags as the English text", () => {
    const mismatchList: string[] = [];

    for (const [path, leaf] of leafByPath) {
      const source = sourceTextByPath.get(path);
      const sourceElementList = typeof source === "string" ? parseOrNull(source) : null;
      const elementList = typeof leaf === "string" ? parseOrNull(leaf) : null;

      // Keys, types and syntax have tests of their own.
      if (sourceElementList === null || elementList === null) continue;

      const result = isStructurallySame(sourceElementList, elementList);

      if (!result.success) mismatchList.push(`${path}: ${result.error?.message ?? "differs"}`);
    }

    expect(mismatchList).toEqual([]);
  });
});
