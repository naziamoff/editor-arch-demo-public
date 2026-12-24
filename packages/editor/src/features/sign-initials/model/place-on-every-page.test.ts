import { expect, it } from "vitest";
import { placeAt } from "@/entities/signature/model/place-signature";
import { placeOnEveryPage } from "./place-on-every-page";

const drawing = { width: 60, height: 30 };

it("puts a copy on each page at the same share of its width and height", () => {
  const page = { width: 600, height: 800 };
  const box = placeAt(drawing, { x: 540, y: 760 }, 28, page);

  const result = placeOnEveryPage(drawing, { box, page }, 28, [
    { pageId: "p1", width: 600, height: 800 },
    { pageId: "p2", width: 300, height: 400 },
  ]);

  expect(result[0]).toEqual({ pageId: "p1", box });
  expect(result[1]!.pageId).toBe("p2");
  // The centre is 90% across and 95% down on both pages.
  expect(result[1]!.box.position.x + result[1]!.box.width / 2).toBeCloseTo(270, 1);
  expect(result[1]!.box.position.y + result[1]!.box.height / 2).toBeCloseTo(380, 1);
});

it("keeps every copy inside its page, however small the page", () => {
  const page = { width: 600, height: 800 };
  const box = placeAt(drawing, { x: 600, y: 800 }, 28, page);

  const [copy] = placeOnEveryPage(drawing, { box, page }, 28, [{ pageId: "small", width: 100, height: 50 }]);

  expect(copy!.box.position.x + copy!.box.width).toBeLessThanOrEqual(100);
  expect(copy!.box.position.y + copy!.box.height).toBeLessThanOrEqual(50);
});

it("puts each copy where the click was as the pages are shown, upright on a turned page", () => {
  const page = { width: 600, height: 800 };
  const box = placeAt(drawing, { x: 540, y: 760 }, 28, page);

  const [copy] = placeOnEveryPage(drawing, { box, page }, 28, [{ pageId: "turned", width: 600, height: 800, turn: 90 }]);

  // Shown 800 wide and 600 tall: 90% across and 95% down is (720, 570) on the screen, which is (570, 80) on the page.
  expect(copy!.box.rotation).toBe(270);
  expect(copy!.box.position.x + copy!.box.width / 2).toBeCloseTo(570, 1);
  expect(copy!.box.position.y + copy!.box.height / 2).toBeCloseTo(80, 1);
});
