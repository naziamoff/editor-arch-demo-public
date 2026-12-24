import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { hexToHsv, hsvToHex, normalizeHex } from "./color";

/** The colour picker shows a colour as HSV and stores it as hex: a colour that only passes through the picker must not change. */

const hexArb = fc.integer({ min: 0, max: 0xffffff }).map((value) => `#${value.toString(16).padStart(6, "0")}`);

describe("colour round trip", () => {
  it("hex to HSV and back is the same colour", async () => {
    await fc.assert(
      fc.property(hexArb, (hex) => {
        expect(hsvToHex(hexToHsv(hex))).toBe(hex);
      }),
    );
  });

  it("HSV stays in its ranges for any colour", async () => {
    await fc.assert(
      fc.property(hexArb, (hex) => {
        const { h, s, v } = hexToHsv(hex);

        expect(h).toBeGreaterThanOrEqual(0);
        expect(h).toBeLessThan(360);
        expect(s).toBeGreaterThanOrEqual(0);
        expect(s).toBeLessThanOrEqual(1);
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }),
    );
  });

  it("normalising is idempotent and ignores case, the hash and surrounding spaces", async () => {
    await fc.assert(
      fc.property(hexArb, fc.boolean(), fc.boolean(), (hex, upper, withoutHash) => {
        const typed = ` ${withoutHash ? hex.slice(1) : hex} `;
        const normalized = normalizeHex(upper ? typed.toUpperCase() : typed);

        expect(normalized).toBe(hex);
        expect(normalizeHex(normalized ?? "")).toBe(normalized);
      }),
    );
  });
});
