/** AES-CBC through Web Crypto, which every browser and Node have: no cipher code of our own to get wrong. */

const BLOCK = 16;

function asBuffer(bytes: Uint8Array): ArrayBuffer {
  return bytes.slice().buffer;
}

async function cbcKey(key: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", asBuffer(key), { name: "AES-CBC" }, false, ["encrypt"]);
}

/** AES-CBC with PKCS#7 padding, as a PDF's strings and streams take it. */
export async function encryptPadded(key: Uint8Array, iv: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const cipher = await crypto.subtle.encrypt({ name: "AES-CBC", iv: asBuffer(iv) }, await cbcKey(key), asBuffer(data));

  return new Uint8Array(cipher);
}

/**
 * AES-CBC without padding, for data whose length is a whole number of blocks. Web Crypto always pads, and the
 * padding is one block appended after the data, so the blocks before it are exactly the unpadded cipher.
 */
export async function encryptUnpadded(key: Uint8Array, iv: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  if (data.length % BLOCK !== 0) throw new Error(`unpadded AES needs whole blocks, got ${data.length} bytes`);

  return (await encryptPadded(key, iv, data)).subarray(0, data.length);
}

/**
 * AES-CBC decryption without padding, for whole blocks. Web Crypto insists on valid padding, so one block is added
 * that decrypts to a full block of padding: the cipher of 16 × 0x10 chained on the last real block. What comes back
 * is then exactly the plain blocks.
 */
export async function decryptUnpadded(key: Uint8Array, iv: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  if (data.length === 0) return new Uint8Array();
  if (data.length % BLOCK !== 0) throw new Error(`unpadded AES needs whole blocks, got ${data.length} bytes`);

  const lastBlock = data.subarray(data.length - BLOCK);
  const paddingBlock = (await encryptPadded(key, lastBlock, new Uint8Array(BLOCK).fill(BLOCK))).subarray(0, BLOCK);
  const extended = new Uint8Array(data.length + BLOCK);

  extended.set(data);
  extended.set(paddingBlock, data.length);

  const plain = await crypto.subtle.decrypt({ name: "AES-CBC", iv: asBuffer(iv) }, await decryptKey(key), asBuffer(extended));

  return new Uint8Array(plain);
}

/**
 * AES-CBC with PKCS#7 padding, as a PDF's strings and streams hold it: the IV first, then the cipher. Lenient as
 * viewers are: a broken last block or padding is cut rather than refused.
 */
export async function decryptWithIv(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  if (data.length < BLOCK) return new Uint8Array();

  const cipher = data.subarray(BLOCK, BLOCK + Math.floor((data.length - BLOCK) / BLOCK) * BLOCK);
  const plain = await decryptUnpadded(key, data.subarray(0, BLOCK), cipher);
  const padding = plain[plain.length - 1] ?? 0;
  const isPadded = padding >= 1 && padding <= BLOCK && plain.subarray(plain.length - padding).every((byte) => byte === padding);

  return isPadded ? plain.subarray(0, plain.length - padding) : plain;
}

async function decryptKey(key: Uint8Array): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", asBuffer(key), { name: "AES-CBC" }, false, ["decrypt"]);
}

export function randomBytes(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

export const AES_BLOCK = BLOCK;
