import { PDFArray, PDFBool, PDFDict, PDFHexString, PDFName, PDFNumber, PDFString, type PDFObject, type PDFRef } from "pdf-lib";
import { EngineError } from "../engine-error";
import { decryptUnpadded, decryptWithIv } from "./aes";
import { md5 } from "./md5";
import { concat, hashPassword, passwordBytes } from "./password-hash";
import { rc4 } from "./rc4";

/** How a string or a stream is encrypted: as its crypt filter says. */
type Cipher = "none" | "rc4" | "aes-128" | "aes-256";

/** Opens what the file's standard security handler locked, once the password proved right. */
export interface Unlocked {
  decryptString(ref: PDFRef, bytes: Uint8Array): Promise<Uint8Array>;
  decryptStream(ref: PDFRef, bytes: Uint8Array): Promise<Uint8Array>;
  /** The metadata stream is left plain (`/EncryptMetadata false`). */
  isMetadataPlain: boolean;
}

/** The 32 bytes a password is padded with, and the whole of an empty one (ISO 32000-2, algorithm 2). */
const PASSWORD_PADDING = Uint8Array.from([
  0x28, 0xbf, 0x4e, 0x5e, 0x4e, 0x75, 0x8a, 0x41, 0x64, 0x00, 0x4e, 0x56, 0xff, 0xfa, 0x01, 0x08, 0x2e, 0x2e, 0x00, 0xb6, 0xd0, 0x68, 0x3e, 0x80, 0x2f, 0x0c,
  0xa9, 0xfe, 0x64, 0x53, 0x69, 0x7a,
]);

const ZERO_IV = new Uint8Array(16);

function unsupported(message: string): EngineError {
  return new EngineError("encryption-unsupported", { message });
}

function bytesOf(dict: PDFDict, key: string): Uint8Array {
  const value = dict.lookup(PDFName.of(key));

  if (value instanceof PDFString || value instanceof PDFHexString) return value.asBytes();

  throw unsupported(`the encryption dictionary has no /${key}`);
}

function numberOf(dict: PDFDict, key: string, fallback: number): number {
  const value = dict.lookup(PDFName.of(key));

  return value instanceof PDFNumber ? value.asNumber() : fallback;
}

function nameOf(dict: PDFDict | undefined, key: string): string | undefined {
  const value = dict?.lookup(PDFName.of(key));

  return value instanceof PDFName ? value.decodeText() : undefined;
}

function sameBytes(a: Uint8Array, b: Uint8Array): boolean {
  return a.length === b.length && a.every((byte, index) => byte === b[index]);
}

/** Latin-1, as revisions 2–4 take a password: they predate Unicode passwords. */
function legacyPasswordBytes(password: string): Uint8Array {
  return Uint8Array.from(Array.from(password.slice(0, 32), (char) => char.charCodeAt(0) & 0xff));
}

function padPassword(password: Uint8Array): Uint8Array {
  return concat(password.subarray(0, 32), PASSWORD_PADDING).subarray(0, 32);
}

/** The cipher a crypt filter names; V1–V2 have no filters and use RC4 throughout. */
function cipherOf(encrypt: PDFDict, version: number, filterKey: "StmF" | "StrF"): Cipher {
  if (version < 4) return "rc4";

  const filterName = nameOf(encrypt, filterKey) ?? "Identity";

  if (filterName === "Identity") return "none";

  const filters = encrypt.lookup(PDFName.of("CF"));
  const filter = filters instanceof PDFDict ? filters.lookup(PDFName.of(filterName)) : undefined;
  const method = nameOf(filter instanceof PDFDict ? filter : undefined, "CFM");

  if (method === "V2") return "rc4";
  if (method === "AESV2") return "aes-128";
  if (method === "AESV3") return "aes-256";
  if (method === "None") return "none";

  throw unsupported(`crypt filter method ${method ?? "(none)"} is not supported`);
}

/** Revisions 2–4: the file key from the user's password (algorithm 2). */
function legacyFileKey(encrypt: PDFDict, password: Uint8Array, firstId: Uint8Array, revision: number, keyLength: number, isMetadataPlain: boolean) {
  const permissions = new Uint8Array(4);

  new DataView(permissions.buffer).setInt32(0, numberOf(encrypt, "P", 0), true);

  let key = md5(concat(padPassword(password), bytesOf(encrypt, "O").subarray(0, 32), permissions, firstId, revision >= 4 && isMetadataPlain ? new Uint8Array([0xff, 0xff, 0xff, 0xff]) : new Uint8Array()));

  if (revision >= 3) for (let round = 0; round < 50; round += 1) key = md5(key.subarray(0, keyLength));

  return key.subarray(0, keyLength);
}

/** Revisions 2–4: whether `key` is the one /U was made with (algorithms 4 and 5). */
function isLegacyUserKey(encrypt: PDFDict, key: Uint8Array, firstId: Uint8Array, revision: number): boolean {
  const userEntry = bytesOf(encrypt, "U");

  if (revision === 2) return sameBytes(rc4(key, PASSWORD_PADDING), userEntry.subarray(0, 32));

  let check = rc4(key, md5(concat(PASSWORD_PADDING, firstId)));

  for (let round = 1; round <= 19; round += 1) check = rc4(key.map((byte) => byte ^ round), check);

  return sameBytes(check, userEntry.subarray(0, 16));
}

/** Revisions 2–4: the user's password hidden in /O, read with the owner's (algorithm 7). */
function userPasswordFromOwner(encrypt: PDFDict, password: Uint8Array, revision: number, keyLength: number): Uint8Array {
  let key = md5(padPassword(password));

  if (revision >= 3) for (let round = 0; round < 50; round += 1) key = md5(key);
  key = key.subarray(0, keyLength);

  let userPassword = bytesOf(encrypt, "O").subarray(0, 32);

  if (revision === 2) return rc4(key, userPassword);
  for (let round = 19; round >= 0; round -= 1) userPassword = rc4(key.map((byte) => byte ^ round), userPassword);

  return userPassword;
}

/** Revisions 5–6: the file key unwrapped from /UE or /OE by whichever password `password` is (algorithms 2.A). */
async function modernFileKey(encrypt: PDFDict, password: string, revision: 5 | 6): Promise<Uint8Array | null> {
  const entered = passwordBytes(password);
  const userEntry = bytesOf(encrypt, "U").subarray(0, 48);
  const ownerEntry = bytesOf(encrypt, "O").subarray(0, 48);

  if (sameBytes(await hashPassword(entered, ownerEntry.subarray(32, 40), userEntry, revision), ownerEntry.subarray(0, 32))) {
    return decryptUnpadded(await hashPassword(entered, ownerEntry.subarray(40, 48), userEntry, revision), ZERO_IV, bytesOf(encrypt, "OE").subarray(0, 32));
  }
  if (sameBytes(await hashPassword(entered, userEntry.subarray(32, 40), new Uint8Array(), revision), userEntry.subarray(0, 32))) {
    return decryptUnpadded(await hashPassword(entered, userEntry.subarray(40, 48), new Uint8Array(), revision), ZERO_IV, bytesOf(encrypt, "UE").subarray(0, 32));
  }

  return null;
}

/** Revisions 2–4 key each object apart: the file key with the object's number and generation (algorithm 1). */
function objectKey(fileKey: Uint8Array, ref: PDFRef, isAes: boolean): Uint8Array {
  const suffix = new Uint8Array([ref.objectNumber & 0xff, (ref.objectNumber >> 8) & 0xff, (ref.objectNumber >> 16) & 0xff, ref.generationNumber & 0xff, (ref.generationNumber >> 8) & 0xff]);
  const salt = isAes ? new Uint8Array([0x73, 0x41, 0x6c, 0x54]) : new Uint8Array();

  return md5(concat(fileKey, suffix, salt)).subarray(0, Math.min(fileKey.length + 5, 16));
}

function decryptWith(fileKey: Uint8Array, cipher: Cipher, ref: PDFRef, bytes: Uint8Array): Promise<Uint8Array> {
  switch (cipher) {
    case "none":
      return Promise.resolve(bytes);
    case "rc4":
      return Promise.resolve(rc4(objectKey(fileKey, ref, false), bytes));
    case "aes-128":
      return decryptWithIv(objectKey(fileKey, ref, true), bytes);
    case "aes-256":
      return decryptWithIv(fileKey, bytes);
  }
}

/**
 * Checks `password` against the file's standard security handler, as the user's or the owner's, and gives what opens
 * its strings and streams. Throws `password-incorrect` when it is neither, `encryption-unsupported` for a handler or
 * a cipher the standard does not define.
 */
export async function unlockStandardSecurity(encrypt: PDFDict, firstId: Uint8Array, password: string): Promise<Unlocked> {
  if (nameOf(encrypt, "Filter") !== "Standard") throw unsupported(`security handler ${nameOf(encrypt, "Filter") ?? "(none)"} is not supported`);

  const version = numberOf(encrypt, "V", 0);
  const revision = numberOf(encrypt, "R", 0);
  const metadataEntry = encrypt.lookup(PDFName.of("EncryptMetadata"));
  const isMetadataPlain = metadataEntry instanceof PDFBool && !metadataEntry.asBoolean();
  const stringCipher = cipherOf(encrypt, version, "StrF");
  const streamCipher = cipherOf(encrypt, version, "StmF");
  let fileKey: Uint8Array | null = null;

  if (revision === 5 || revision === 6) {
    fileKey = await modernFileKey(encrypt, password, revision);
  } else if (revision >= 2 && revision <= 4) {
    const keyLength = revision === 2 ? 5 : numberOf(encrypt, "Length", version >= 4 ? 128 : 40) / 8;
    const tryUser = (candidate: Uint8Array) => {
      const key = legacyFileKey(encrypt, candidate, firstId, revision, keyLength, isMetadataPlain);

      return isLegacyUserKey(encrypt, key, firstId, revision) ? key : null;
    };
    const entered = legacyPasswordBytes(password);

    fileKey = tryUser(entered) ?? tryUser(userPasswordFromOwner(encrypt, entered, revision, keyLength));
  } else {
    throw unsupported(`security handler revision ${revision} is not supported`);
  }

  if (fileKey === null) throw new EngineError("password-incorrect", { message: "the password does not open the file", facts: { revision } });

  const key = fileKey;

  return {
    decryptString: (ref, bytes) => decryptWith(key, stringCipher, ref, bytes),
    decryptStream: (ref, bytes) => decryptWith(key, streamCipher, ref, bytes),
    isMetadataPlain,
  };
}

/** The values a walk may meet: strings are swapped for plain ones, dictionaries and arrays changed in place. */
export async function decryptStrings(value: PDFObject, decrypt: (bytes: Uint8Array) => Promise<Uint8Array>): Promise<PDFObject> {
  if (value instanceof PDFString || value instanceof PDFHexString) {
    const plain = await decrypt(value.asBytes());

    return PDFHexString.of(Array.from(plain, (byte) => byte.toString(16).padStart(2, "0")).join(""));
  }
  if (value instanceof PDFArray) {
    for (let index = 0; index < value.size(); index += 1) value.set(index, await decryptStrings(value.get(index), decrypt));
  } else if (value instanceof PDFDict) {
    for (const [key, entry] of value.entries()) value.set(key, await decryptStrings(entry, decrypt));
  }

  return value;
}
