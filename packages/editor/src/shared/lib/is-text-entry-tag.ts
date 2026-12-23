const TEXT_ENTRY_TAG_NAME_LIST = ["INPUT", "TEXTAREA", "SELECT"];

/** The key goes to what the user types in, not to the page: a shortcut leaves it alone. */
export function isTextEntryTag(targetTagName: string | null): boolean {
  return targetTagName !== null && TEXT_ENTRY_TAG_NAME_LIST.includes(targetTagName);
}
