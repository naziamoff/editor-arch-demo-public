import { expect, it } from "vitest";
import { hexToHsv, hsvToHex, normalizeHex } from "./color";

it("accepts six hex digits with or without #, and nothing else", () => {
  expect(normalizeHex("E5484D")).toBe("#e5484d");
  expect(normalizeHex(" #2F7BFF ")).toBe("#2f7bff");
  expect(normalizeHex("#fff")).toBeNull();
  expect(normalizeHex("red")).toBeNull();
});

it.each(["#e5484d", "#2f7bff", "#16a34a", "#000000", "#ffffff", "#7c5cff"])("round-trips %s through HSV", (hex) => {
  expect(hsvToHex(hexToHsv(hex))).toBe(hex);
});

it("reads pure red as hue 0, full saturation and brightness", () => {
  expect(hexToHsv("#ff0000")).toEqual({ h: 0, s: 1, v: 1 });
});
