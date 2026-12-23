import { expect, it } from "vitest";
import { nudgeOffset } from "./nudge-offset";

const press = (key: string, isShiftPressed = false) => ({ key, isShiftPressed, isOtherModifierPressed: false, targetTagName: "BODY" });

it("moves one page unit along the arrow, ten with Shift", () => {
  expect(nudgeOffset(press("ArrowLeft"))).toEqual({ x: -1, y: 0 });
  expect(nudgeOffset(press("ArrowDown"))).toEqual({ x: 0, y: 1 });
  expect(nudgeOffset(press("ArrowUp", true))).toEqual({ x: 0, y: -10 });
});

it("leaves other keys, other shortcuts and typing alone", () => {
  expect(nudgeOffset(press("Enter"))).toBeNull();
  expect(nudgeOffset({ ...press("ArrowLeft"), isOtherModifierPressed: true })).toBeNull();
  expect(nudgeOffset({ ...press("ArrowLeft"), targetTagName: "INPUT" })).toBeNull();
});
