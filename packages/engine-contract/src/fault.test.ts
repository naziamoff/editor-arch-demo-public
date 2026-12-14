import { expect, it } from "vitest";
import { faultOf } from "./fault";

it("reads the fault an error of ours carries", () => {
  const error = Object.assign(new Error("text edit failed"), {
    fault: { layer: "engine", code: "no-glyph", facts: { font: "Helvetica", scripts: "latin,cyrillic" } },
  });

  expect(faultOf(error)).toEqual({ layer: "engine", code: "no-glyph", facts: { font: "Helvetica", scripts: "latin,cyrillic" } });
});

it("finds nothing on someone else's errors", () => {
  expect(faultOf(new TypeError("boom"))).toBeNull();
  expect(faultOf("boom")).toBeNull();
  expect(faultOf(null)).toBeNull();
  expect(faultOf(Object.assign(new Error("boom"), { fault: "no-glyph" }))).toBeNull();
});

it("refuses facts that are not plain values, so nothing nested slips past the check", () => {
  const error = Object.assign(new Error("boom"), {
    fault: { layer: "engine", code: "no-glyph", facts: { text: { quoted: "Привіт" } } },
  });

  expect(faultOf(error)).toBeNull();
});
