import { isTextEntryTag } from "@/shared/lib/is-text-entry-tag";

interface ShortcutEvent {
  key: string;
  targetTagName: string | null;
}

export function isDeleteShortcut({ key, targetTagName }: ShortcutEvent): boolean {
  const isDeleteKey = key === "Delete" || key === "Backspace";

  return isDeleteKey && !isTextEntryTag(targetTagName);
}
