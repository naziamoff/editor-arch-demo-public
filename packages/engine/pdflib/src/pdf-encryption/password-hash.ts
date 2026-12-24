import { encryptUnpadded } from "./aes";

/** A password longer than this is cut to it, as every viewer cuts it (ISO 32000-2, 7.6.4.3.2). */
const PASSWORD_BYTE_LIMIT = 127;

/** The password as the security handler of revision 6 takes it: UTF-8, at most 127 bytes. */
export function passwordBytes(password: string): Uint8Array {
  return new TextEncoder().encode(password.normalize("NFKC")).subarray(0, PASSWORD_BYTE_LIMIT);
}

function concat(...partList: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(partList.reduce((sum, part) => sum + part.length, 0));
  let offset = 0;

  for (const part of partList) {
    out.set(part, offset);
    offset += part.length;
  }

  return out;
}

async function digest(algorithm: "SHA-256" | "SHA-384" | "SHA-512", data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest(algorithm, data.slice().buffer));
}

const HASH_BY_REMAINDER = ["SHA-256", "SHA-384", "SHA-512"] as const;

/**
 * The hash of revision 6 (ISO 32000-2, algorithm 2.B): SHA-256 of the password and salt, then at least 64 rounds of
 * AES-128 and a SHA-2 picked by the round's own output. `userKey` is the 48 bytes of /U when the owner's password is
 * hashed, empty otherwise. Revision 5, an Adobe extension the standard dropped, stops at the SHA-256.
 */
export async function hashPassword(
  password: Uint8Array,
  salt: Uint8Array,
  userKey: Uint8Array = new Uint8Array(),
  revision: 5 | 6 = 6,
): Promise<Uint8Array> {
  let key = await digest("SHA-256", concat(password, salt, userKey));

  if (revision === 5) return key;

  for (let round = 0; ; round += 1) {
    const block = concat(password, key, userKey);
    const repeated = new Uint8Array(block.length * 64);

    for (let copy = 0; copy < 64; copy += 1) repeated.set(block, copy * block.length);

    const encrypted = await encryptUnpadded(key.subarray(0, 16), key.subarray(16, 32), repeated);
    // The first 16 bytes as a big number mod 3: since 256 ≡ 1 (mod 3), the sum of the bytes mod 3 is the same.
    const remainder = encrypted.subarray(0, 16).reduce((sum, byte) => sum + byte, 0) % 3;

    key = await digest(HASH_BY_REMAINDER[remainder] ?? "SHA-256", encrypted);

    const last = encrypted[encrypted.length - 1] ?? 0;

    if (round >= 63 && last <= round + 1 - 32) break;
  }

  return key.subarray(0, 32);
}

export { concat };
