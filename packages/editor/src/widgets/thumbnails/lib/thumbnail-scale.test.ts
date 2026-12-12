import { expect, it } from "vitest";
import { THUMBNAIL_WIDTH, toThumbnailScale } from "./thumbnail-scale";

it("fits the page width into the thumbnail width", () => {
  expect(toThumbnailScale(THUMBNAIL_WIDTH * 4)).toBe(0.25);
});

it("keeps the scale usable for a page without width", () => {
  expect(toThumbnailScale(0)).toBe(1);
});
