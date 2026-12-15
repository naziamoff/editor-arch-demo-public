/**
 * A content-stream tokeniser that records byte offsets.
 *
 * Offsets are the point. Rewriting a text run means splicing bytes into the
 * original buffer, so every operator we did not touch survives byte-identical
 * — including ones this tokeniser does not understand. Rebuilding a stream
 * from a parsed representation would quietly normalise numbers, drop comments
 * and re-encode strings, and the text invariant would start failing for
 * reasons that have nothing to do with the edit.
 */

export type TokenKind =
  "number" | "name" | "string" | "hexstring" | "array" | "dict" | "keyword";

/**
 * One token, with the bytes it spans in the tokenised buffer (`end`
 * exclusive). `name` holds a name already decoded — `/Fm#200` is `Fm 0`, so
 * look it up with `nameKey` — or a keyword's text; `items` holds an array's
 * elements, or a dictionary's keys and values in one flat list.
 */
export type Token = {
  readonly kind: TokenKind;
  readonly start: number;
  readonly end: number;
  /** Decoded bytes, for string and hexstring tokens only. */
  readonly bytes?: Uint8Array;
  readonly number?: number;
  readonly name?: string;
  readonly items?: readonly Token[];
};

/**
 * An operator and the operands written before it — content streams are
 * postfix, so `/F1 12 Tf` is `Tf` with two operands. An inline image
 * (`BI … ID … EI`) comes back whole, as one `BI` with no operands.
 */
export type Instruction = {
  readonly operator: string;
  readonly operands: readonly Token[];
  /** Byte span of the whole instruction, operands included. */
  readonly start: number;
  readonly end: number;
};

const SPACE = new Set([0x00, 0x09, 0x0a, 0x0c, 0x0d, 0x20]);
const DELIM = new Set([0x28, 0x29, 0x3c, 0x3e, 0x5b, 0x5d, 0x7b, 0x7d, 0x2f, 0x25]);

const isSpace = (b: number) => SPACE.has(b);
const isDelim = (b: number) => DELIM.has(b);
const isRegular = (b: number) => !isSpace(b) && !isDelim(b);

class Reader {
  pos = 0;
  constructor(readonly bytes: Uint8Array) {}

  atEnd(): boolean {
    return this.pos >= this.bytes.length;
  }

  peek(offset = 0): number {
    return this.bytes[this.pos + offset] ?? -1;
  }

  skipSpaceAndComments(): void {
    for (;;) {
      while (!this.atEnd() && isSpace(this.peek())) this.pos++;
      if (this.peek() !== 0x25) return; // '%'
      while (!this.atEnd() && this.peek() !== 0x0a && this.peek() !== 0x0d) this.pos++;
    }
  }
}

function readLiteralString(r: Reader): Token {
  const start = r.pos;
  r.pos++; // '('
  const out: number[] = [];
  let depth = 1;
  while (!r.atEnd()) {
    const b = r.peek();
    r.pos++;
    if (b === 0x5c) {
      // backslash
      const e = r.peek();
      r.pos++;
      switch (e) {
        case 0x6e:
          out.push(0x0a);
          break;
        case 0x72:
          out.push(0x0d);
          break;
        case 0x74:
          out.push(0x09);
          break;
        case 0x62:
          out.push(0x08);
          break;
        case 0x66:
          out.push(0x0c);
          break;
        case 0x0a:
          break; // line continuation
        case 0x0d:
          if (r.peek() === 0x0a) r.pos++;
          break;
        default:
          if (e >= 0x30 && e <= 0x37) {
            let code = e - 0x30;
            for (let i = 0; i < 2; i++) {
              const d = r.peek();
              if (d < 0x30 || d > 0x37) break;
              code = code * 8 + (d - 0x30);
              r.pos++;
            }
            out.push(code & 0xff);
          } else {
            out.push(e);
          }
      }
      continue;
    }
    if (b === 0x28) depth++;
    if (b === 0x29) {
      depth--;
      if (depth === 0) break;
    }
    out.push(b);
  }
  return { kind: "string", start, end: r.pos, bytes: Uint8Array.from(out) };
}

function readHexString(r: Reader): Token {
  const start = r.pos;
  r.pos++; // '<'
  const digits: number[] = [];
  while (!r.atEnd() && r.peek() !== 0x3e) {
    const b = r.peek();
    r.pos++;
    const d =
      b >= 0x30 && b <= 0x39
        ? b - 0x30
        : b >= 0x41 && b <= 0x46
          ? b - 0x37
          : b >= 0x61 && b <= 0x66
            ? b - 0x57
            : -1;
    if (d >= 0) digits.push(d);
  }
  r.pos++; // '>'
  if (digits.length % 2 === 1) digits.push(0);
  const out = new Uint8Array(digits.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = ((digits[i * 2] ?? 0) << 4) | (digits[i * 2 + 1] ?? 0);
  }
  return { kind: "hexstring", start, end: r.pos, bytes: out };
}

function readName(r: Reader): Token {
  const start = r.pos;
  r.pos++; // '/'
  let name = "";
  while (!r.atEnd() && isRegular(r.peek())) {
    const b = r.peek();
    r.pos++;
    if (b === 0x23) {
      const hex = String.fromCharCode(r.peek(), r.peek(1));
      const v = Number.parseInt(hex, 16);
      if (Number.isFinite(v)) {
        r.pos += 2;
        name += String.fromCharCode(v);
        continue;
      }
    }
    name += String.fromCharCode(b);
  }
  return { kind: "name", start, end: r.pos, name };
}

function readToken(r: Reader): Token | null {
  r.skipSpaceAndComments();
  if (r.atEnd()) return null;
  const b = r.peek();

  if (b === 0x28) return readLiteralString(r);
  if (b === 0x2f) return readName(r);
  if (b === 0x3c) {
    if (r.peek(1) === 0x3c) return readDict(r);
    return readHexString(r);
  }
  if (b === 0x5b) return readArray(r);
  if (b === 0x5d || b === 0x3e || b === 0x29) {
    // Stray closer — consume it so the scan cannot loop.
    const start = r.pos;
    r.pos++;
    return { kind: "keyword", start, end: r.pos, name: String.fromCharCode(b) };
  }

  const start = r.pos;
  while (!r.atEnd() && isRegular(r.peek())) r.pos++;
  if (r.pos === start) r.pos++;
  const text = latin1(r.bytes.subarray(start, r.pos));
  if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(text)) {
    return { kind: "number", start, end: r.pos, number: Number.parseFloat(text) };
  }
  return { kind: "keyword", start, end: r.pos, name: text };
}

function readArray(r: Reader): Token {
  const start = r.pos;
  r.pos++; // '['
  const items: Token[] = [];
  for (;;) {
    r.skipSpaceAndComments();
    if (r.atEnd()) break;
    if (r.peek() === 0x5d) {
      r.pos++;
      break;
    }
    const token = readToken(r);
    if (!token) break;
    if (token.kind === "keyword" && token.name === "]") break;
    items.push(token);
  }
  return { kind: "array", start, end: r.pos, items };
}

function readDict(r: Reader): Token {
  const start = r.pos;
  r.pos += 2; // '<<'
  const items: Token[] = [];
  for (;;) {
    r.skipSpaceAndComments();
    if (r.atEnd()) break;
    if (r.peek() === 0x3e && r.peek(1) === 0x3e) {
      r.pos += 2;
      break;
    }
    const token = readToken(r);
    if (!token) break;
    items.push(token);
  }
  return { kind: "dict", start, end: r.pos, items };
}

/**
 * Inline images put arbitrary binary between `ID` and `EI`, which will happily
 * contain bytes that look like operators. Swallow the whole construct or the
 * tokeniser desynchronises and every offset after it is wrong.
 */
function skipInlineImage(r: Reader): number {
  while (!r.atEnd()) {
    if (
      r.peek() === 0x49 && // I
      r.peek(1) === 0x44 && // D
      (r.pos + 2 >= r.bytes.length || !isRegular(r.peek(2)))
    ) {
      r.pos += 3;
      break;
    }
    r.pos++;
  }
  while (!r.atEnd()) {
    if (
      r.peek() === 0x45 && // E
      r.peek(1) === 0x49 && // I
      (r.pos === 0 || isSpace(r.bytes[r.pos - 1] ?? 0x20)) &&
      (r.pos + 2 >= r.bytes.length || !isRegular(r.peek(2)))
    ) {
      r.pos += 2;
      return r.pos;
    }
    r.pos++;
  }
  return r.pos;
}

/**
 * Reads a decoded content stream — or a CMap, which shares its syntax — into
 * instructions that keep their byte offsets. Lenient: a stray closing
 * delimiter becomes a one-character keyword and an unterminated string runs to
 * the end, so damaged content is read as far as it goes rather than rejected.
 * `true`, `false` and `null` are operands, not operators.
 */
export function tokenise(bytes: Uint8Array): Instruction[] {
  const r = new Reader(bytes);
  const out: Instruction[] = [];
  let operands: Token[] = [];
  let operandStart = 0;

  for (;;) {
    r.skipSpaceAndComments();
    if (r.atEnd()) break;
    if (operands.length === 0) operandStart = r.pos;

    const token = readToken(r);
    if (!token) break;

    if (token.kind !== "keyword") {
      operands.push(token);
      continue;
    }

    const op = token.name ?? "";
    if (op === "BI") {
      const end = skipInlineImage(r);
      out.push({ operator: "BI", operands: [], start: token.start, end });
      operands = [];
      continue;
    }
    if (op === "true" || op === "false" || op === "null") {
      operands.push(token);
      continue;
    }

    out.push({
      operator: op,
      operands,
      start: operands.length > 0 ? operandStart : token.start,
      end: token.end,
    });
    operands = [];
  }

  return out;
}

// ---------------------------------------------------------------------------
// Serialising
// ---------------------------------------------------------------------------

/**
 * Bytes as a string of the same length, one character per byte (0–255). A
 * lossless view for matching and logging, not a text decoding: what the codes
 * mean is up to the font's encoding.
 */
export function latin1(bytes: Uint8Array): string {
  let out = "";
  for (const b of bytes) out += String.fromCharCode(b);
  return out;
}

/**
 * The reverse of `latin1`: one byte per UTF-16 code unit, keeping its low
 * eight bits. For writing operators and syntax, not for encoding user text.
 */
export function latin1Bytes(text: string): Uint8Array {
  const out = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) out[i] = text.charCodeAt(i) & 0xff;
  return out;
}

/** A PDF literal string. Escapes the three characters that must be escaped. */
export function encodeLiteralString(bytes: Uint8Array): Uint8Array {
  const out: number[] = [0x28];
  for (const b of bytes) {
    if (b === 0x28 || b === 0x29 || b === 0x5c) out.push(0x5c, b);
    else if (b === 0x0d) out.push(0x5c, 0x72);
    else if (b === 0x0a) out.push(0x5c, 0x6e);
    else out.push(b);
  }
  out.push(0x29);
  return Uint8Array.from(out);
}

/**
 * A name as the document's dictionaries key it: `#` and every character the
 * syntax will not take bare written as `#` and two capitals, the way pdf-lib
 * writes its keys (`asString`). The tokeniser hands a name over decoded —
 * `/Fm#200` is `Fm 0` — and looked up or compared as it came, it matched no
 * key that needed escaping, and written back after a `/` it was two tokens.
 */
export function nameKey(name: string): string {
  let out = "";
  for (let i = 0; i < name.length; i++) {
    const code = name.charCodeAt(i);
    out +=
      code > 0x20 && code < 0x7f && code !== 0x23 && !isDelim(code)
        ? name.charAt(i)
        : `#${code.toString(16).toUpperCase().padStart(2, "0")}`;
  }
  return out;
}

/** Bytes as a PDF hex string operand, `<0AFF>`: two upper-case digits a byte. */
export function encodeHexString(bytes: Uint8Array): Uint8Array {
  let hex = "<";
  for (const b of bytes) hex += b.toString(16).padStart(2, "0").toUpperCase();
  return latin1Bytes(hex + ">");
}

/**
 * One edit for `applySplices`: the original bytes from `start` up to, not
 * including, `end` give way to `replacement`. Offsets come from the tokeniser.
 */
export type Splice = {
  readonly start: number;
  readonly end: number;
  readonly replacement: Uint8Array;
};

/**
 * Applies splices to the original bytes. Everything outside a splice is copied
 * verbatim — the property the whole rewriting strategy rests on.
 */
export function applySplices(bytes: Uint8Array, splices: readonly Splice[]): Uint8Array {
  const ordered = [...splices].sort((a, b) => a.start - b.start);
  for (let i = 1; i < ordered.length; i++) {
    const prev = ordered[i - 1];
    const cur = ordered[i];
    if (prev && cur && cur.start < prev.end) {
      throw new Error("overlapping splices: refusing to corrupt the stream");
    }
  }

  const size =
    bytes.length +
    ordered.reduce((n, s) => n + s.replacement.length - (s.end - s.start), 0);
  const out = new Uint8Array(size);
  let read = 0;
  let write = 0;
  for (const s of ordered) {
    out.set(bytes.subarray(read, s.start), write);
    write += s.start - read;
    out.set(s.replacement, write);
    write += s.replacement.length;
    read = s.end;
  }
  out.set(bytes.subarray(read), write);
  return out;
}

/**
 * The text-showing operators: `Tj`, `TJ`, `'` and `"`. Their string operands
 * are character codes in the current font's encoding, not Unicode; read them
 * with `showTextBytes` and a `FontEncoding`.
 */
export const TEXT_SHOWING = new Set(["Tj", "TJ", "'", '"']);

/** Concatenates the string operands of a text-showing operator. */
export function showTextBytes(instruction: Instruction): Uint8Array {
  const parts: Uint8Array[] = [];
  const collect = (token: Token) => {
    if (token.bytes) parts.push(token.bytes);
    else if (token.items) for (const item of token.items) collect(item);
  };
  for (const operand of instruction.operands) collect(operand);
  const total = parts.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(total);
  let at = 0;
  for (const p of parts) {
    out.set(p, at);
    at += p.length;
  }
  return out;
}
