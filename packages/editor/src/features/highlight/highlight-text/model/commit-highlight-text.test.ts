import { expect, it } from "vitest";
import { recordTrack } from "@/shared/analytics/testing/record-track";
import { commitHighlightText } from "./commit-highlight-text";

const rect = (y: number) => ({ position: { x: 0, y }, width: 40, height: 10 });
const selection = { pageId: "p1", rectList: [rect(0), rect(12), rect(24)], color: "#a5f3a1" };

it("tracks the highlight and how many lines it covers once the core accepted it", async () => {
  const { track, eventList } = recordTrack();

  await commitHighlightText({ commitChange: () => Promise.resolve(), track }, selection, { pageIndex: 2, colorIndex: 1 });

  expect(eventList).toEqual([{ name: "highlight.textAdded", payload: { pageIndex: 2, colorIndex: 1, lineCount: 3 } }]);
});

it("tracks nothing when the core refused the change", async () => {
  const { track, eventList } = recordTrack();
  const commitChange = () => Promise.reject(new Error("refused"));

  await expect(commitHighlightText({ commitChange, track }, selection, { pageIndex: 2, colorIndex: 1 })).rejects.toThrow();
  expect(eventList).toEqual([]);
});
