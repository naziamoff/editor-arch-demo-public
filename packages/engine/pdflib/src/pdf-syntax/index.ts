/**
 * pdf-syntax (t0) — PDF byte syntax: the content-stream tokeniser and the font
 * encodings that decide what a string operand's bytes mean.
 *
 * Split out of `pdf-write` because that package had outgrown the ~1,500 line
 * ceiling and the next substantial change to export was due — see
 * docs/architecture.md, which names this seam. Everything here is byte
 * processing over a document that already exists: it reads and rewrites PDF
 * syntax, and knows nothing about manifests, fidelity states or export.
 *
 * Tier 0, so it runs unmodified in Node and `pdf-read` may share the tokeniser
 * instead of inferring run identity from pdf.js. It depends on pdf-lib for the
 * object model only — no DOM, no network, no pdf.js.
 */

export {
  applySplices,
  encodeHexString,
  encodeLiteralString,
  latin1,
  latin1Bytes,
  nameKey,
  showTextBytes,
  tokenise,
  TEXT_SHOWING,
  type Instruction,
  type Splice,
  type Token,
} from "./content-stream";

export { decodeNamesInEitherCase } from "./names";

export {
  encodeWinAnsi,
  parseCodespace,
  parseToUnicode,
  readFontEncodings,
  readPageFontEncodings,
  type FontEncoding,
  type Codespace,
  type ToUnicodeMap,
} from "./font-encoding";
