interface ShortcutEvent {
  key: string;
  targetTagName: string | null;
}

const TEXT_ENTRY_TAG_NAME_LIST = ["INPUT", "TEXTAREA", "SELECT"];

export function isDeleteShortcut({ key, targetTagName }: ShortcutEvent): boolean {
  const isDeleteKey = key === "Delete" || key === "Backspace";
  const isTypingInField = targetTagName !== null && TEXT_ENTRY_TAG_NAME_LIST.includes(targetTagName);

  return isDeleteKey && !isTypingInField;
}
