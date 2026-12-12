/** A copy with its own buffer, so callers can hand it to Blob/File without pdf-lib's buffer leaking. */
export function copyBytes(bytes: Uint8Array): Uint8Array {
  const copy = new Uint8Array(bytes.byteLength);

  copy.set(bytes);

  return copy;
}
