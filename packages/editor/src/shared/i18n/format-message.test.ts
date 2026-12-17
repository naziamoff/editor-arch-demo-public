import { expect, it, vi } from "vitest";
import { formatMessage } from "./format-message";

it("puts each value into its placeholder", () => {
  expect(formatMessage("Pages {page} / {total}", { page: 3, total: 12 }, "en")).toBe("Pages 3 / 12");
});

it("writes numbers the way the locale does", () => {
  expect(formatMessage("renders: {count}", { count: 12345 }, "en")).toBe("renders: 12,345");
  expect(formatMessage("рендерів: {count}", { count: 12345 }, "uk")).toBe("рендерів: 12\u00a0345");
});

it("leaves a placeholder without a value as it is, so the slip shows", () => {
  expect(formatMessage("Pages {page} / {total}", { page: 3 }, "en")).toBe("Pages 3 / {total}");
});

it("returns a text without values untouched", () => {
  expect(formatMessage("Undo", undefined, "en")).toBe("Undo");
});

it("builds the number formatter of a locale once, not on every text", () => {
  const numberFormatSpy = vi.spyOn(Intl, "NumberFormat");

  for (let count = 0; count < 3; count++) formatMessage("renders: {count}", { count }, "de");

  expect(numberFormatSpy).toHaveBeenCalledTimes(1);
  expect(formatMessage("renders: {count}", { count: 12345 }, "de")).toBe("renders: 12.345");

  numberFormatSpy.mockRestore();
});
