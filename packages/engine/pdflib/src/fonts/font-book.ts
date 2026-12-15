import type { PDFDocument, PDFFont, PDFRef } from "pdf-lib";
import { EngineError } from "../engine-error";
import { isRtlScript, type FontFile, type Script } from "../text-shaping";

/** Where the writer gets a catalogue font's bytes; the sdk plugs in the files bundled with the writer. */
export type LoadFont = (file: FontFile) => Promise<Uint8Array>;

/** A catalogue face embedded in the document, under the resource name pages show it by. */
export interface EmbeddedFace {
  resourceName: string;
  ref: PDFRef;
  font: PDFFont;
  /** True when the face has a glyph for every letter of `text`. */
  covers(text: string): boolean;
}

/** Spaces, joiners and other format characters take no glyph of their own. */
const NO_GLYPH_NEEDED = /[\p{White_Space}\p{Cf}]/u;

/**
 * The catalogue faces of one document. A face is loaded and embedded the first time text needs it, and
 * embedded as a subset: the file keeps only the glyphs its text uses, however large the font.
 */
export interface FontBook {
  /** Loads and embeds every file not embedded yet. Rejects with `font-unavailable` when one cannot be loaded. */
  prepare(fileList: readonly FontFile[], scripts: string[]): Promise<void>;
  /** A face `prepare` embedded; undefined before that. */
  faceOf(file: FontFile): EmbeddedFace | undefined;
  /** Call before every `PDFDocument.save()`: see `fillSubsetGaps`. */
  beforeSave(): void;
}

/** The parts of pdf-lib's `CustomFontSubsetEmbedder` and fontkit's subset that `fillSubsetGaps` mends. */
interface SubsetEmbedderInternals {
  font: { getGlyph(id: number): { id: number } };
  subset?: { glyphs: number[] };
  glyphs: unknown[];
  glyphIdMap: Map<number, number>;
  glyphCache: { invalidate(): void };
}

/**
 * Works around a pdf-lib 1.17 bug that breaks the second save of a subset font. Saving a subset, fontkit adds the
 * components of composite glyphs to it (Arimo's "й" is "и" plus a breve), and pdf-lib's own glyph list never hears
 * of them: text encoded after that save gets ids past a gap, and the next save fails in `computeWidths` on the
 * missing entry. This puts the subset's glyphs into the gaps, so widths and ToUnicode cover every id.
 */
function fillSubsetGaps(font: PDFFont): void {
  const embedder = (font as unknown as { embedder: SubsetEmbedderInternals }).embedder;
  const subsetGlyphIdList = embedder.subset?.glyphs;

  if (subsetGlyphIdList === undefined) return;

  let filled = false;

  // Id 0 is .notdef, which pdf-lib keeps out of its list: subset id `n` sits at index `n - 1`.
  for (let subsetId = 1; subsetId < subsetGlyphIdList.length; subsetId += 1) {
    const glyphId = subsetGlyphIdList[subsetId];

    if (embedder.glyphs[subsetId - 1] !== undefined || glyphId === undefined) continue;

    const glyph = embedder.font.getGlyph(glyphId);

    embedder.glyphs[subsetId - 1] = glyph;
    embedder.glyphIdMap.set(glyph.id, subsetId);
    filled = true;
  }

  if (filled) embedder.glyphCache.invalidate();
}

export function createFontBook(document: PDFDocument, loadFont: LoadFont | undefined): FontBook {
  const faceByFile = new Map<string, EmbeddedFace>();
  let fontkitPromise: Promise<void> | undefined;

  // fontkit is loaded with the first catalogue face, not with the writer: most documents never need it.
  const registerFontkit = () => {
    fontkitPromise ??= import("./fontkit").then(({ fontkit }) => document.registerFontkit(fontkit));

    return fontkitPromise;
  };

  const embed = async (file: FontFile, scripts: string[]): Promise<void> => {
    let bytes: Uint8Array;

    try {
      if (loadFont === undefined) throw new Error("the writer was opened without a font loader");
      bytes = await loadFont(file);
    } catch (cause) {
      // The loader's own error stays in `cause`: it says why (a 404, a font that was never fetched).
      throw new EngineError("font-unavailable", {
        message: `font ${file.file} could not be loaded`,
        facts: { font: file.file, scripts: scripts.join(",") },
        cause,
      });
    }

    await registerFontkit();

    const font = await document.embedFont(bytes, { subset: true });
    const characterSet = new Set(font.getCharacterSet());

    faceByFile.set(file.file, {
      resourceName: `EdSub-${file.file.replace(/\.ttf$/, "")}`,
      ref: font.ref,
      font,
      covers: (text) =>
        [...text].every((character) => NO_GLYPH_NEEDED.test(character) || characterSet.has(character.codePointAt(0) ?? 0)),
    });
  };

  return {
    prepare: async (fileList, scripts) => {
      const missing = new Map(fileList.filter((file) => !faceByFile.has(file.file)).map((file) => [file.file, file]));

      for (const file of missing.values()) await embed(file, scripts);
    },
    faceOf: (file) => faceByFile.get(file.file),
    beforeSave: () => {
      for (const face of faceByFile.values()) fillSubsetGaps(face.font);
    },
  };
}

/**
 * Operators that show `text` (in reading order) in `face`: fontkit shapes it and lays it out as drawn,
 * right to left included. `spaceEm` is the space a justified line adds after each space.
 */
export function showInFace(face: EmbeddedFace, text: string, script: Script, spaceEm: number): string {
  if (spaceEm === 0) return `${face.font.encodeText(text).toString()} Tj`;

  // Words are shaped one by one so the gap can go between them; a right-to-left line draws its last word first.
  const tokenList = text.split(/( )/).filter((token) => token.length > 0);
  const drawnList = isRtlScript(script) ? tokenList.reverse() : tokenList;
  const gap = -Math.round(spaceEm * 1000);
  const partList = drawnList.map((token) => `${face.font.encodeText(token).toString()}${token === " " ? ` ${gap}` : ""}`);

  return `[${partList.join(" ")}] TJ`;
}
