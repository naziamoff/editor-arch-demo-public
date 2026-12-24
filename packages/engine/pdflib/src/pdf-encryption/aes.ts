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

export function randomBytes(length: number): Uint8Array {
  return crypto.getRandomValues(new Uint8Array(length));
}

export const AES_BLOCK = BLOCK;
