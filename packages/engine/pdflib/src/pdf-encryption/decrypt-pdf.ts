import { PDFArray, PDFDict, PDFHexString, PDFName, PDFObjectStreamParser, PDFParser, PDFRawStream, PDFRef, PDFString, PDFWriter, type PDFContext } from "pdf-lib";
import { EngineError } from "../engine-error";
import { decryptStrings, unlockStandardSecurity } from "./security-handler";

/** An object stream's contents are encrypted, so pdf-lib must not read them as it parses: it is renamed until they are plain. */
const LOCKED_OBJECT_STREAM = PDFName.of("LockedObjStm");
const TYPE = PDFName.of("Type");
const OBJECT_STREAM = PDFName.of("ObjStm");
const METADATA = PDFName.of("Metadata");

interface ParserHooks {
  parseObject(): unknown;
  parseDocument(): Promise<PDFContext>;
}

/**
 * Every object of the file, still encrypted, as pdf-lib parses them. Object streams are kept as they are, and read
 * once they are decrypted.
 */
async function parseLocked(bytes: Uint8Array): Promise<PDFContext> {
  const parser = PDFParser.forBytesWithOptions(bytes) as unknown as ParserHooks;
  const parseObject = parser.parseObject.bind(parser);

  parser.parseObject = () => {
    const object = parseObject();

    if (object instanceof PDFRawStream && object.dict.get(TYPE) === OBJECT_STREAM) object.dict.set(TYPE, LOCKED_OBJECT_STREAM);

    return object;
  };

  return parser.parseDocument().catch((cause: unknown) => {
    throw new EngineError("invalid-pdf", { message: `pdf-lib could not parse the locked file (${bytes.byteLength} bytes)`, facts: { byteLength: bytes.byteLength }, cause });
  });
}

const ENCRYPT_KEY = Uint8Array.from("/Encrypt", (char) => char.charCodeAt(0));

/**
 * Whether the file may be locked: its bytes name /Encrypt, as the trailer of every locked file does. A scan, far
 * cheaper than the parse `decryptWithPassword` needs; a file that only mentions the word costs that parse and comes
 * back as it was.
 */
export function mayBeLocked(bytes: Uint8Array): boolean {
  for (let at = bytes.indexOf(ENCRYPT_KEY[0] ?? 0); at >= 0; at = bytes.indexOf(ENCRYPT_KEY[0] ?? 0, at + 1)) {
    if (ENCRYPT_KEY.every((byte, offset) => bytes[at + offset] === byte)) return true;
  }

  return false;
}

function firstIdOf(context: PDFContext): Uint8Array {
  const id = context.trailerInfo.ID;
  const first = id instanceof PDFArray ? id.lookup(0) : undefined;

  return first instanceof PDFString || first instanceof PDFHexString ? first.asBytes() : new Uint8Array();
}

/**
 * The file in `bytes`, locked with a password, as a plain file: every string and stream decrypted and the lock gone,
 * so pdf.js and pdf-lib open it as any other. `password` may be the user's or the owner's. Throws an `EngineError`:
 * `password-incorrect` when the password does not open it, `encryption-unsupported` when it is not locked by the
 * standard security handler. Bytes with no lock come back as they are.
 */
export async function decryptWithPassword(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  const context = await parseLocked(bytes);
  const encryptEntry = context.trailerInfo.Encrypt;
  const encryptRef = encryptEntry instanceof PDFRef ? encryptEntry : undefined;
  const encrypt = encryptEntry === undefined ? undefined : context.lookup(encryptEntry);

  if (!(encrypt instanceof PDFDict)) return bytes;

  const unlocked = await unlockStandardSecurity(encrypt, firstIdOf(context), password);
  const lockedObjectStreamList: PDFRawStream[] = [];

  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (encryptRef !== undefined && ref === encryptRef) continue;

    const decryptString = (data: Uint8Array) => unlocked.decryptString(ref, data);

    if (object instanceof PDFRawStream) {
      await decryptStrings(object.dict, decryptString);

      const isPlainMetadata = unlocked.isMetadataPlain && object.dict.get(TYPE) === METADATA;
      const plain = PDFRawStream.of(object.dict, isPlainMetadata ? object.getContents() : await unlocked.decryptStream(ref, object.getContents()));

      context.assign(ref, plain);
      if (object.dict.get(TYPE) === LOCKED_OBJECT_STREAM) lockedObjectStreamList.push(plain);
    } else {
      context.assign(ref, await decryptStrings(object, decryptString));
    }
  }

  // Their objects were never encrypted on their own: the stream as a whole was.
  for (const stream of lockedObjectStreamList) {
    stream.dict.set(TYPE, OBJECT_STREAM);
    await PDFObjectStreamParser.forStream(stream).parseIntoContext();
  }
  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (lockedObjectStreamList.includes(object as PDFRawStream)) context.delete(ref);
  }

  if (encryptRef !== undefined) context.delete(encryptRef);
  context.trailerInfo.Encrypt = undefined;
  // The trailer's /Size follows it: the lock and the object streams are gone.
  context.largestObjectNumber = Math.max(0, ...context.enumerateIndirectObjects().map(([ref]) => ref.objectNumber));

  return PDFWriter.forContext(context, Infinity).serializeToBuffer();
}
