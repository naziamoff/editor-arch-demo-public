import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { normalizeDegrees, rotatePoint } from "./rotation";

/** Turning is what the screen and the exported PDF both apply to a mark, so it has to behave like a rotation for any input. */

const PRECISION = 1e-6;
const pointArb = fc.record({ x: fc.double({ min: -1e4, max: 1e4, noNaN: true }), y: fc.double({ min: -1e4, max: 1e4, noNaN: true }) });
const angleArb = fc.double({ min: -1e4, max: 1e4, noNaN: true });

const distance = (from: { x: number; y: number }, to: { x: number; y: number }) => Math.hypot(to.x - from.x, to.y - from.y);

describe("rotatePoint", () => {
  it("turning by an angle and back by the same angle returns the point", async () => {
    await fc.assert(
      fc.property(pointArb, pointArb, angleArb, (point, center, degrees) => {
        const back = rotatePoint(rotatePoint(point, center, degrees), center, -degrees);

        expect(distance(back, point)).toBeLessThan(PRECISION);
      }),
    );
  });

  it("keeps the point's distance from the centre", async () => {
    await fc.assert(
      fc.property(pointArb, pointArb, angleArb, (point, center, degrees) => {
        expect(Math.abs(distance(rotatePoint(point, center, degrees), center) - distance(point, center))).toBeLessThan(PRECISION);
      }),
    );
  });

  it("two turns add up", async () => {
    await fc.assert(
      fc.property(pointArb, pointArb, angleArb, angleArb, (point, center, first, second) => {
        const twice = rotatePoint(rotatePoint(point, center, first), center, second);

        expect(distance(twice, rotatePoint(point, center, first + second))).toBeLessThan(PRECISION);
      }),
    );
  });
});

describe("normalizeDegrees", () => {
  it("lands in [0, 360) and differs from the input by whole turns", async () => {
    await fc.assert(
      fc.property(fc.integer({ min: -1e6, max: 1e6 }), (degrees) => {
        const normalized = normalizeDegrees(degrees);

        expect(normalized).toBeGreaterThanOrEqual(0);
        expect(normalized).toBeLessThan(360);
        // Compared with ===, not toBe: −360 % 360 is −0, still a whole number of turns.
        expect((degrees - normalized) % 360 === 0).toBe(true);
      }),
    );
  });
});
