import { expect, it } from "vitest";
import { isDuplicateShortcut } from "./is-duplicate-shortcut";

it("treats ⌘D or Ctrl+D on the page as Duplicate", () => {
  expect(isDuplicateShortcut({ key: "d", isModifierPressed: true, targetTagName: "BODY" })).toBe(true);
  expect(isDuplicateShortcut({ key: "D", isModifierPressed: true, targetTagName: "BUTTON" })).toBe(true);
});

it("leaves a plain D and typing in a field alone", () => {
  expect(isDuplicateShortcut({ key: "d", isModifierPressed: false, targetTagName: "BODY" })).toBe(false);
  expect(isDuplicateShortcut({ key: "d", isModifierPressed: true, targetTagName: "INPUT" })).toBe(false);
});
