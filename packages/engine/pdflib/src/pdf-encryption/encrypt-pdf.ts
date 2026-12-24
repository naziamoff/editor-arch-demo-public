import { PDFArray, PDFDict, PDFDocument, PDFHexString, PDFObject, PDFRawStream, PDFString, type PDFContext } from "pdf-lib";
import { encryptPadded, encryptUnpadded, randomBytes } from "./aes";
import { concat, hashPassword, passwordBytes } from "./password-hash";

/**
 * Every permission granted: bits 1–2 must be 0, bits 7–8 and 13–32 must be 1 (ISO 32000-2, table 22). The password
 * only stops the file from opening; once open, it may be printed, copied and changed.
 */
const ALL_PERMISSIONS = -4;

const ZERO_IV = new Uint8Array(16);

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function hexString(bytes: Uint8Array): PDFHexString {
  return PDFHexString.of(toHex(bytes));
}

/** The /U or /O entry with its /UE or /OE: the hash that checks the password, and the file key wrapped by it. */
async function passwordEntries(password: Uint8Array, fileKey: Uint8Array, userKey?: Uint8Array) {
  const validationSalt = randomBytes(8);
  const keySalt = randomBytes(8);
  const check = concat(await hashPassword(password, validationSalt, userKey), validationSalt, keySalt);
  const wrappedKey = await encryptUnpadded(await hashPassword(password, keySalt, userKey), ZERO_IV, fileKey);

  return { check, wrappedKey };
}

/** /Perms: the permissions sealed with the file key, so a reader can tell they were not changed. */
async function sealedPermissions(fileKey: Uint8Array): Promise<Uint8Array> {
  const block = new Uint8Array(16);

  new DataView(block.buffer).setInt32(0, ALL_PERMISSIONS, true);
  block.set([0xff, 0xff, 0xff, 0xff], 4);
  // "T": the metadata is encrypted too; "adb" is fixed.
  block.set([0x54, 0x61, 0x64, 0x62], 8);
  block.set(randomBytes(4), 12);

  return encryptUnpadded(fileKey, ZERO_IV, block);
}

/** The standard security handler, revision 6: AES-256, the strongest the format has, which every current viewer opens. */
async function encryptDictionary(context: PDFContext, password: Uint8Array, fileKey: Uint8Array): Promise<PDFDict> {
  const user = await passwordEntries(password, fileKey);
  // The owner's password is the same: every permission is granted, so there is nothing more for an owner to unlock.
  const owner = await passwordEntries(password, fileKey, user.check);

  return context.obj({
    Filter: "Standard",
    V: 5,
    R: 6,
    Length: 256,
    CF: { StdCF: { AuthEvent: "DocOpen", CFM: "AESV3", Length: 32 } },
    StmF: "StdCF",
    StrF: "StdCF",
    U: hexString(user.check),
    UE: hexString(user.wrappedKey),
    O: hexString(owner.check),
    OE: hexString(owner.wrappedKey),
    P: ALL_PERMISSIONS,
    Perms: hexString(await sealedPermissions(fileKey)),
    EncryptMetadata: true,
  });
}

/** AESV3: a fresh IV ahead of each string's or stream's cipher, the key the file key itself. */
async function encryptBytes(fileKey: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const iv = randomBytes(16);

  return concat(iv, await encryptPadded(fileKey, iv, data));
}

/** The value with every string in it encrypted, dictionaries and arrays changed in place; a string comes back new. */
async function encryptValue(fileKey: Uint8Array, value: PDFObject): Promise<PDFObject> {
  if (value instanceof PDFString || value instanceof PDFHexString) return hexString(await encryptBytes(fileKey, value.asBytes()));
  if (value instanceof PDFArray) {
    for (let index = 0; index < value.size(); index += 1) value.set(index, await encryptValue(fileKey, value.get(index)));
  } else if (value instanceof PDFDict) {
    for (const [key, entry] of value.entries()) value.set(key, await encryptValue(fileKey, entry));
  }

  return value;
}

/** /ID: the file's first identifier stays, so the file is still known as itself; the second says it changed. */
function fileIdentifier(context: PDFContext): PDFArray {
  const current = context.trailerInfo.ID;
  const first = current instanceof PDFArray ? current.get(0) : undefined;
  const firstBytes = first instanceof PDFString || first instanceof PDFHexString ? first.asBytes() : randomBytes(16);

  return context.obj([hexString(firstBytes), hexString(randomBytes(16))]);
}

/**
 * The file in `bytes` locked with `password`: it opens only with it. Every string and stream is encrypted with
 * AES-256 under a random file key, which the password unwraps. The bytes must be a file pdf-lib wrote, not yet
 * encrypted.
 */
export async function encryptWithPassword(bytes: Uint8Array, password: string): Promise<Uint8Array> {
  const document = await PDFDocument.load(bytes, { updateMetadata: false });
  const { context } = document;
  const fileKey = randomBytes(32);

  for (const [ref, object] of context.enumerateIndirectObjects()) {
    if (object instanceof PDFRawStream) {
      await encryptValue(fileKey, object.dict);
      context.assign(ref, PDFRawStream.of(object.dict, await encryptBytes(fileKey, object.getContents())));
    } else {
      context.assign(ref, await encryptValue(fileKey, object));
    }
  }

  // Added after the walk: the encryption dictionary is the one object that stays as it is.
  context.trailerInfo.Encrypt = context.register(await encryptDictionary(context, passwordBytes(password), fileKey));
  context.trailerInfo.ID = fileIdentifier(context);

  // Without object streams: inside one, a string would be encrypted twice, once alone and once with the stream.
  return document.save({ useObjectStreams: false, updateFieldAppearances: false, addDefaultPage: false });
}

