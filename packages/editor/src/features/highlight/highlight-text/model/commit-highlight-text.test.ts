import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { commitHighlightText } from "./commit-highlight-text";

const rect = (y: number) => ({ position: { x: 0, y }, width: 40, height: 10 });
const selection = { pageId: "p1", rectList: [rect(0), rect(12), rect(24)], color: "#a5f3a1" };

it("tells the host about the highlight and how many lines it covers once the core accepted it", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await commitHighlightText({ commitChange: () => Promise.resolve(), notifyHostAboutEvent }, selection, { pageIndex: 2, colorIndex: 1 });

  expect(eventList).toEqual([{ name: "highlight.textAdded", payload: { pageIndex: 2, colorIndex: 1, lineCount: 3 } }]);
});

it("tells the host nothing when the core refused the change", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const commitChange = () => Promise.reject(new Error("refused"));

  await expect(commitHighlightText({ commitChange, notifyHostAboutEvent }, selection, { pageIndex: 2, colorIndex: 1 })).rejects.toThrow();
  expect(eventList).toEqual([]);
});
