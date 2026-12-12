import type { PageEngine } from "@editor/engine-contract/page-engine";

// A fake "PDF" is one byte per page; the byte is the page's label as a char code.
export function fakePdfBytes(pageLabelList: string[]): Uint8Array {
  return new Uint8Array(pageLabelList.map((label) => label.charCodeAt(0)));
}

export interface FakePageEngine extends PageEngine {
  readPages(bytes: Uint8Array): string[];
}

export function createFakePageEngine(): FakePageEngine {
  return {
    readPages: (bytes) => Array.from(bytes, (code) => String.fromCharCode(code)),
    countPages: async (bytes) => bytes.length,
    extractPages: async (bytes, pageIndexList) => {
      return new Uint8Array(
        pageIndexList.map((pageIndex) => {
          const code = bytes[pageIndex];

          if (code === undefined) throw new Error(`fake PDF has no page ${pageIndex}`);

          return code;
        }),
      );
    },
    concatDocuments: async (byteList) => new Uint8Array(byteList.flatMap((bytes) => Array.from(bytes))),
  };
}
