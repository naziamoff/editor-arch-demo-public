import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { compile } from "sass-embedded";
import { describe, expect, it } from "vitest";

const tokensUrl = new URL("../../../packages/ui-kit/src/styles/_design-tokens.scss", import.meta.url);
const themesPath = fileURLToPath(new URL("./editor-themes.scss", import.meta.url));

describe("host editor themes", () => {
  it("declares only keys the editor has tokens for", async () => {
    const tokenSource = await readFile(tokensUrl, "utf8");
    const keySet = new Set([...tokenSource.matchAll(/^\$editor-[a-z0-9-]+:\s*var\(\s*--([a-z0-9-]+)/gm)].map(([, key]) => key));
    const { css } = await compile(themesPath);
    const declaredKeyList = [...new Set([...css.matchAll(/--(editor-[a-z0-9-]+)\s*:/g)].map(([, key]) => key))];

    expect(declaredKeyList.length).toBeGreaterThan(0);
    expect(declaredKeyList.filter((key) => !keySet.has(key))).toEqual([]);
  });
});
