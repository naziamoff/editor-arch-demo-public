import { expect, it } from "vitest";
import { engineFailureOf } from "./engine-failure";

it("reads the failure an engine attached to its error", () => {
  const error = Object.assign(new Error("text edit failed"), {
    failure: { reason: "no-glyph", font: "Helvetica", scripts: ["latin", "cyrillic"] },
  });

  expect(engineFailureOf(error)).toEqual({ reason: "no-glyph", font: "Helvetica", scripts: ["latin", "cyrillic"] });
});

it("finds nothing on errors without a failure", () => {
  expect(engineFailureOf(new Error("boom"))).toBeNull();
  expect(engineFailureOf("boom")).toBeNull();
  expect(engineFailureOf(Object.assign(new Error("boom"), { failure: "no-glyph" }))).toBeNull();
});
