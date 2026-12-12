import { expect, it } from "vitest";
import { toRect } from "@/shared/lib/rect";
import { buildHighlightAreaPayload } from "./build-highlight-area-payload";

it("builds no change from an accidental click without a drag", () => {
  expect(buildHighlightAreaPayload("page-1", toRect({ x: 20, y: 30 }, { x: 21, y: 31 }), "#ffe066")).toBeNull();
});

it("builds the change payload from a real drag", () => {
  expect(buildHighlightAreaPayload("page-1", toRect({ x: 20, y: 30 }, { x: 120, y: 50 }), "#ffe066")).toEqual({
    pageId: "page-1",
    position: { x: 20, y: 30 },
    width: 100,
    height: 20,
    color: "#ffe066",
  });
});
