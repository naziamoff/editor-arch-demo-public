import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { commitHighlightArea } from "./commit-highlight-area";

const area = { pageId: "p1", position: { x: 0, y: 0 }, width: 40, height: 10, color: "#ffe066" };

it("tracks the highlight once the core accepted it, without the colour itself", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await commitHighlightArea({ submitChange: () => Promise.resolve(), notifyHostAboutEvent }, area, {
    pageIndex: 0,
    colorIndex: 1,
  });

  expect(eventList).toEqual([{ name: "highlight.areaAdded", payload: { pageIndex: 0, colorIndex: 1 } }]);
});

it("tracks nothing when the core refused the change", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const submitChange = () => Promise.reject(new Error("refused"));

  await expect(
    commitHighlightArea({ submitChange, notifyHostAboutEvent }, area, { pageIndex: 0, colorIndex: 1 }),
  ).rejects.toThrow();
  expect(eventList).toEqual([]);
});
