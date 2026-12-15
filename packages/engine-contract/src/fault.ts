/**
 * Facts about a failure that are safe to send to the host's monitoring: numbers, flags and our own identifiers
 * (a page id, a change type, a font file, a writing system's name). Never text taken from the document.
 */
export type SafeFacts = Readonly<Record<string, string | number | boolean>>;

/** The part of the editor a failure comes from. */
export type FaultLayer = "engine" | "document" | "editor" | "sdk";

/**
 * What went wrong, said by the code that saw it go wrong. An error of ours carries it as its `fault` field and keeps
 * what it failed on in the standard `cause`, so a failure reaches the host as a chain from the action down to its
 * root. The error's `message` is for developers and may quote the document: the host is only sent `code` and `facts`.
 *
 * A protocol rather than a base class: the engines take only types from this package, so each layer has its own
 * error class with this field, and `faultOf` reads it without knowing which one threw.
 */
export interface Fault {
  layer: FaultLayer;
  /** Stable across releases, e.g. `"font-unavailable"`, `"page-rebuild-failed"`. */
  code: string;
  facts: SafeFacts;
}

function isSafeFacts(value: unknown): value is SafeFacts {
  if (typeof value !== "object" || value === null) return false;

  return Object.values(value).every((fact) => ["string", "number", "boolean"].includes(typeof fact));
}

/** Reads the fault an error of ours carries; null for any other error, which is someone else's (a library, the browser). */
export function faultOf(error: unknown): Fault | null {
  if (typeof error !== "object" || error === null || !("fault" in error)) return null;

  const { fault } = error;

  if (typeof fault !== "object" || fault === null) return null;
  if (!("layer" in fault) || !("code" in fault) || !("facts" in fault)) return null;
  if (typeof fault.layer !== "string" || typeof fault.code !== "string" || !isSafeFacts(fault.facts)) return null;

  return fault as Fault;
}
