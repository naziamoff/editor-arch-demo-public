import { useCallback } from "react";
import type { TextFragment, TextKeyOf } from "./text-dictionary";
import { useTextTable } from "./TextProvider";

/**
 * Looks texts up in the editor's dictionary. Pass the slice's own fragment, `useText(addTextTexts)`, and the
 * compiler checks every key against it. Without a fragment the keys are plain strings: only for keys that come
 * from another slice, such as a tool's look the toolbar shows.
 */
export function useText<TFragment extends TextFragment>(fragment: TFragment): (key: TextKeyOf<TFragment>) => string;
export function useText(): (key: string) => string;
export function useText(_fragment?: TextFragment): (key: string) => string {
  const table = useTextTable();

  // A key with no text shows as itself: the dictionary test catches a slice the app forgot to merge.
  return useCallback((key: string) => table[key] ?? key, [table]);
}
