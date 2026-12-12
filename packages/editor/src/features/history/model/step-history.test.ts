import { expect, it } from "vitest";
import { recordTrack } from "@/shared/analytics/testing/record-track";
import { stepHistory } from "./step-history";

it("tracks the step once the core has undone the change", async () => {
  const { track, eventList } = recordTrack();

  await stepHistory({ step: () => Promise.resolve(), canStep: true, track }, "undo");

  expect(eventList).toEqual([{ name: "history.stepped", payload: { direction: "undo" } }]);
});

it("tracks nothing when the core failed to step", async () => {
  const { track, eventList } = recordTrack();
  const step = () => Promise.reject(new Error("writer failed"));

  await expect(stepHistory({ step, canStep: true, track }, "redo")).rejects.toThrow();
  expect(eventList).toEqual([]);
});

it("neither steps nor tracks when there is nothing to step", async () => {
  const { track, eventList } = recordTrack();
  let stepCount = 0;
  const step = async () => {
    stepCount += 1;
  };

  await stepHistory({ step, canStep: false, track }, "undo");

  expect(stepCount).toBe(0);
  expect(eventList).toEqual([]);
});
