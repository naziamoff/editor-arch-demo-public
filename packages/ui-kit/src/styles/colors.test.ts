import { fileURLToPath, pathToFileURL } from "node:url";
import { compileString, type Importer } from "sass-embedded";
import { describe, expect, it } from "vitest";

const stylesUrl = new URL("./", import.meta.url);

// Stands in for the consumer's `@editor/tenant-theme` alias: the tenant mapping is the given source.
function tenantImporter(tenantSource: string | null): Importer {
  return {
    canonicalize: (url) => (url === "@editor/tenant-theme" ? new URL("tenant:theme") : null),
    load: () => ({ contents: tenantSource ?? "", syntax: "scss" }),
  };
}

function compileTokens(tenantSource: string | null, tokenNameList: string[]): Record<string, string> {
  const declarations = tokenNameList.map((name) => `  ${name}: colors.$editor-${name}-color;`).join("\n");
  const { css } = compileString(`@use "colors";\n.probe {\n${declarations}\n}`, {
    url: pathToFileURL(fileURLToPath(new URL("probe.scss", stylesUrl))),
    importers: [tenantImporter(tenantSource)],
  });
  return Object.fromEntries([...css.matchAll(/^\s+([a-z-]+): (.+);$/gm)].map(([, name, value]) => [name, value]));
}

describe("editor color tokens", () => {
  it("uses the standalone values when the tenant sets nothing", () => {
    const tokens = compileTokens(null, ["accent", "primary", "tool-active", "primary-hover", "selection"]);
    expect(tokens).toEqual({
      accent: "#15161b",
      primary: "#15161b",
      "tool-active": "rgba(20, 22, 40, 0.08)",
      "primary-hover": "#2c2d35",
      selection: "#2f7bff",
    });
  });

  it("takes the tenant's value for the keys it maps and the standalone value for the rest", () => {
    const tenant = "$brand-blue: #2777df;\n$editor-accent-color: $brand-blue;\n$editor-primary-color: #f7433d;";
    const tokens = compileTokens(tenant, ["accent", "primary", "selection", "text"]);
    expect(tokens).toEqual({ accent: "#2777df", primary: "#f7433d", selection: "#2f7bff", text: "#15161b" });
  });

  it("derives the tool tint and the button hover from the tenant's colors unless it maps them too", () => {
    const derived = compileTokens("$editor-accent-color: #2777df;\n$editor-primary-color: #f7433d;", [
      "tool-active",
      "primary-hover",
    ]);
    expect(derived).toEqual({
      "tool-active": "color-mix(in oklab, #2777df 12%, transparent)",
      "primary-hover": "color-mix(in oklab, #f7433d 86%, #000)",
    });

    const mapped = compileTokens("$editor-accent-color: #2777df;\n$editor-tool-active-color: #eef4fd;", ["tool-active"]);
    expect(mapped).toEqual({ "tool-active": "#eef4fd" });
  });

  it("fails the build on a tenant key that is not an editor token", () => {
    expect(() => compileTokens("$editor-acent-color: #2777df;", ["accent"])).toThrow(/not an editor color token/);
  });
});
