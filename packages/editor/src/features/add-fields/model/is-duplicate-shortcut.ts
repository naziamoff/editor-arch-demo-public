import { isTextEntryTag } from "@/shared/lib/is-text-entry-tag";

interface ShortcutEvent {
  key: string;
  /** ⌘ on a Mac, Ctrl elsewhere. */
  isModifierPressed: boolean;
  targetTagName: string | null;
}

/** ⌘D / Ctrl+D on the page; a press with Shift or Alt is some other shortcut. */
export function isDuplicateShortcut({ key, isModifierPressed, targetTagName }: ShortcutEvent): boolean {
  return isModifierPressed && key.toLowerCase() === "d" && !isTextEntryTag(targetTagName);
}
