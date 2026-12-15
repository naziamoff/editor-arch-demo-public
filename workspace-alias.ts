import { fileURLToPath } from "node:url";

function resolveFromRoot(relativePath: string): string {
  return fileURLToPath(new URL(relativePath, import.meta.url));
}

export const workspaceAlias = {
  "@editor/sdk": resolveFromRoot("./packages/sdk/src"),
  "@editor/editor": resolveFromRoot("./packages/editor/src"),
  "@editor/ui-kit": resolveFromRoot("./packages/ui-kit/src"),
  "@editor/document": resolveFromRoot("./packages/document-core/src"),
  "@editor/geometry": resolveFromRoot("./packages/geometry/src"),
  "@editor/engine-contract": resolveFromRoot("./packages/engine-contract/src"),
  "@editor/engine-pdfium": resolveFromRoot("./packages/engine/pdfium/src"),
  "@editor/engine-pdfjs": resolveFromRoot("./packages/engine/pdfjs/src"),
  "@editor/engine-pdflib": resolveFromRoot("./packages/engine/pdflib/src"),
  "@": resolveFromRoot("./packages/editor/src"),
};
