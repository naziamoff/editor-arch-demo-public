import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/analytics/testing/record-host-events";
import { commitHighlightArea } from "./commit-highlight-area";

const area = { pageId: "p1", position: { x: 0, y: 0 }, width: 40, height: 10, color: "#ffe066" };

it("tracks the highlight once the core accepted it, without the colour itself", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await commitHighlightArea({ commitChange: () => Promise.resolve(), notifyHostAboutEvent }, area, {
    pageIndex: 0,
    colorIndex: 1,
  });

  expect(eventList).toEqual([{ name: "highlight.areaAdded", payload: { pageIndex: 0, colorIndex: 1 } }]);
});

it("tracks nothing when the core refused the change", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const commitChange = () => Promise.reject(new Error("refused"));

  await expect(
    commitHighlightArea({ commitChange, notifyHostAboutEvent }, area, { pageIndex: 0, colorIndex: 1 }),
  ).rejects.toThrow();
  expect(eventList).toEqual([]);
});
