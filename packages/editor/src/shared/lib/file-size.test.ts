import { expect, it } from "vitest";
import { formatFileSize } from "./file-size";

it("says a file's size in the largest unit under a thousand, with a decimal only below ten", () => {
  expect(formatFileSize(512, "en")).toBe("512 bytes");
  expect(formatFileSize(24_300, "en")).toBe("24 kB");
  expect(formatFileSize(2_430_000, "en")).toBe("2.4 MB");
  expect(formatFileSize(2_430_000, "uk")).toBe("2,4 МБ");
});
