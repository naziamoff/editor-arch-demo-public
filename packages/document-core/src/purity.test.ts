import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const SRC = fileURLToPath(new URL(".", import.meta.url));
const PACKAGES = join(SRC, "..", "..");
// The contract with the engines is held to the same rules: both the core and the engines take it.
const CHECKED_DIR_LIST = [SRC, join(PACKAGES, "engine-contract", "src")];

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);

    if (statSync(path).isDirectory()) return sourceFiles(path);
    if (!path.endsWith(".ts")) return [];
    if (path.endsWith(".test.ts")) return [];
    if (path.includes(`${"testing"}/`)) return [];

    return [path];
  });
}

function codeOnly(source: string): string {
  return source
    .replace(/\/\*[\s\S]*?\*\//g, " ")
    .replace(/(^|[^:])\/\/.*$/gm, "$1 ")
    .replace(/"(?:[^"\\]|\\.)*"/g, '""')
    .replace(/'(?:[^'\\]|\\.)*'/g, "''");
}

const BANNED: readonly { pattern: RegExp; why: string }[] = [
  { pattern: /\bwindow\b/, why: "DOM global" },
  { pattern: /\bdocument\.(?!getElementById)/, why: "DOM global" },
  { pattern: /\bnavigator\b/, why: "DOM global" },
  { pattern: /\blocalStorage\b/, why: "browser storage" },
  { pattern: /\bindexedDB\b/, why: "browser storage" },
  { pattern: /\bHTMLCanvasElement\b/, why: "DOM — render belongs to reader/UI, not the model" },
  { pattern: /\bfetch\s*\(/, why: "network I/O" },
  { pattern: /\bXMLHttpRequest\b/, why: "network I/O" },
  { pattern: /\brequire\s*\(\s*["']node:/, why: "Node I/O" },
  { pattern: /from\s+["']node:(fs|http|https|net|child_process)/, why: "Node I/O" },
  { pattern: /\bMath\.random\b/, why: "non-determinism" },
  { pattern: /\bDate\.now\b/, why: "non-determinism" },
  { pattern: /\bnew Date\b/, why: "non-determinism" },
  { pattern: /\bcrypto\.randomUUID\b/, why: "non-determinism" },
  { pattern: /\bperformance\.now\b/, why: "non-determinism" },
  { pattern: /\bpdfjs/i, why: "pdf.js belongs in the reader adapter" },
  { pattern: /\bpdf-lib\b/i, why: "pdf-lib belongs in the writer adapter" },
];

describe("document purity", () => {
  const files = CHECKED_DIR_LIST.flatMap(sourceFiles);

  it("has source files to check", () => {
    expect(files.length).toBeGreaterThan(3);
  });

  it.each(files.map((f) => [f.slice(PACKAGES.length).replace(/\\/g, "/"), f]))(
    "%s uses no browser API, no I/O and no source of non-determinism",
    (_name, path) => {
      const source = codeOnly(readFileSync(path, "utf8"));
      const offences = BANNED.filter(({ pattern }) => pattern.test(source)).map(
        ({ pattern, why }) => `${pattern.source} (${why})`,
      );

      expect(offences).toEqual([]);
    },
  );

  it("depends only on the mark geometry and the engine contract, which themselves depend on nothing", () => {
    const readDependencyNameList = (packageDir: string) => {
      const pkg = JSON.parse(readFileSync(join(packageDir, "package.json"), "utf8")) as {
        dependencies?: Record<string, string>;
      };

      return Object.keys(pkg.dependencies ?? {});
    };

    expect(readDependencyNameList(join(SRC, ".."))).toEqual(["@editor/engine-contract", "@editor/geometry"]);
    expect(readDependencyNameList(join(PACKAGES, "geometry"))).toEqual([]);
    expect(readDependencyNameList(join(PACKAGES, "engine-contract"))).toEqual([]);
  });
});
