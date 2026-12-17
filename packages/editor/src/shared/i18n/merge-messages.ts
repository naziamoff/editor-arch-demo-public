import type { MessageTree } from "./messages";

/**
 * Lays a translation over the source texts: each text the translation has replaces the source one, and the rest
 * stay in the source language. The result has exactly the shape of `source`: a key the source no longer has, or a
 * text where the source has a namespace (or the other way round), is dropped.
 */
export function mergeMessages<TTree extends MessageTree>(source: TTree, translation: unknown): TTree {
  const merged: MessageTree = {};

  for (const [key, sourceValue] of Object.entries(source)) {
    const translated = isMessageTree(translation) ? translation[key] : undefined;

    if (typeof sourceValue === "string") {
      merged[key] = typeof translated === "string" ? translated : sourceValue;
    } else {
      merged[key] = mergeMessages(sourceValue, translated);
    }
  }

  return merged as TTree;
}

function isMessageTree(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
