import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const tokensUrl = new URL("./_design-tokens.scss", import.meta.url);
const packagesPath = fileURLToPath(new URL("../../../", import.meta.url));

async function readTokenDefinitionList(): Promise<{ scssName: string; cssKey: string }[]> {
  const source = await readFile(tokensUrl, "utf8");
  return [...source.matchAll(/^\$([a-z0-9-]+):\s*var\(\s*--([a-z0-9-]+)/gm)].map(([, scssName = "", cssKey = ""]) => ({
    scssName,
    cssKey,
  }));
}

async function listSourcePathList(directory: string): Promise<string[]> {
  const entryList = await readdir(directory, { recursive: true, withFileTypes: true });
  return entryList
    .filter((entry) => entry.isFile() && /\.(scss|tsx?)$/.test(entry.name) && !entry.parentPath.includes("node_modules"))
    .map((entry) => `${entry.parentPath}/${entry.name}`);
}

describe("design tokens", () => {
  it("reads every token from the custom property of the same key", async () => {
    const source = await readFile(tokensUrl, "utf8");
    const definitionList = await readTokenDefinitionList();

    expect(definitionList.length).toBe([...source.matchAll(/^\$editor-/gm)].length);
    for (const { scssName, cssKey } of definitionList) {
      expect(cssKey).toBe(scssName);
    }
  });

  it("is never declared by the editor itself, so a tenant can override every token", async () => {
    const keySet = new Set((await readTokenDefinitionList()).map(({ cssKey }) => cssKey));
    const declarationList: string[] = [];

    for (const path of await listSourcePathList(packagesPath)) {
      const source = await readFile(path, "utf8");
      for (const [, key = ""] of source.matchAll(/["']?--([a-z0-9-]+)["']?\s*:/g)) {
        if (keySet.has(key)) {
          declarationList.push(`${path.slice(packagesPath.length)}: --${key}`);
        }
      }
    }

    expect(declarationList).toEqual([]);
  });
});
