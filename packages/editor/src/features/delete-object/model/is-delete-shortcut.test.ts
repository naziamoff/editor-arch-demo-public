import { expect, it } from "vitest";
import { isDeleteShortcut } from "./is-delete-shortcut";

it("treats Delete and Backspace on the page as the delete shortcut", () => {
  expect(isDeleteShortcut({ key: "Delete", targetTagName: "BODY" })).toBe(true);
  expect(isDeleteShortcut({ key: "Backspace", targetTagName: "DIV" })).toBe(true);
});

it("leaves Backspace alone while the user types in a field", () => {
  expect(isDeleteShortcut({ key: "Backspace", targetTagName: "INPUT" })).toBe(false);
});

it("ignores other keys", () => {
  expect(isDeleteShortcut({ key: "Enter", targetTagName: "BODY" })).toBe(false);
});
