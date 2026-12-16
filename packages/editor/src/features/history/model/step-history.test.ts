import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/analytics/testing/record-host-events";
import { stepHistory } from "./step-history";

it("tracks the step once the core has undone the change", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await stepHistory({ step: () => Promise.resolve(), canStep: true, notifyHostAboutEvent }, "undo");

  expect(eventList).toEqual([{ name: "history.stepped", payload: { direction: "undo" } }]);
});

it("tracks nothing when the core failed to step", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const step = () => Promise.reject(new Error("writer failed"));

  await expect(stepHistory({ step, canStep: true, notifyHostAboutEvent }, "redo")).rejects.toThrow();
  expect(eventList).toEqual([]);
});

it("neither steps nor tracks when there is nothing to step", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  let stepCount = 0;
  const step = async () => {
    stepCount += 1;
  };

  await stepHistory({ step, canStep: false, notifyHostAboutEvent }, "undo");

  expect(stepCount).toBe(0);
  expect(eventList).toEqual([]);
});
