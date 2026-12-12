import { expect, it } from "vitest";
import { parseFieldNumber } from "./clamp-number";

it("clamps to the range and keeps one decimal", () => {
  expect(parseFieldNumber("2.46", 0.5, 24)).toBe(2.5);
  expect(parseFieldNumber("99", 0.5, 24)).toBe(24);
  expect(parseFieldNumber("0", 0.5, 24)).toBe(0.5);
});

it("takes a decimal comma", () => {
  expect(parseFieldNumber("1,5", 0, 10)).toBe(1.5);
});

it("refuses what is not a number", () => {
  expect(parseFieldNumber("", 0, 10)).toBeNull();
  expect(parseFieldNumber("abc", 0, 10)).toBeNull();
});
