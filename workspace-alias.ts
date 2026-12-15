import { fileURLToPath } from "node:url";

function resolveFromRoot(relativePath: string): string {
  return fileURLToPath(new URL(relativePath, import.meta.url));
}

export const workspaceAlias = {
  "@editor/sdk": resolveFromRoot("./packages/sdk/src"),
  "@editor/editor": resolveFromRoot("./packages/editor/src"),
  "@editor/ui-kit": resolveFromRoot("./packages/ui-kit/src"),
  // The tenant theme of the editor's color tokens. A consumer points it at its own mapping; this one is empty (standalone).
  "@editor/tenant-theme": resolveFromRoot("./packages/ui-kit/src/styles/tenant/_theme.scss"),
  "@editor/document": resolveFromRoot("./packages/document/src"),
  "@editor/geometry": resolveFromRoot("./packages/geometry/src"),
  "@editor/engine-contract": resolveFromRoot("./packages/engine-contract/src"),
  "@editor/engine-reader-pdfjs": resolveFromRoot("./packages/engine/reader-pdfjs/src"),
  "@editor/engine-writer": resolveFromRoot("./packages/engine/writer/src"),
  "@": resolveFromRoot("./packages/editor/src"),
};
