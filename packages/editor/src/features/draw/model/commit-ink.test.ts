import { expect, it } from "vitest";
import { recordTrack } from "@/shared/analytics/testing/record-track";
import { DEFAULT_DRAW_SETTINGS } from "../config/draw-config";
import { buildInkFields } from "./build-stroke";
import { commitInk, eraseInk, restyleInk } from "./commit-ink";

const ink = buildInkFields("highlighter", DEFAULT_DRAW_SETTINGS, [{ x: 0, y: 0 }, { x: 20, y: 5 }]);
const accept = () => Promise.resolve();

it("tracks a stroke once the core accepted it, with its brush but not its colour", async () => {
  const { track, eventList } = recordTrack();

  await commitInk({ commitChange: accept, track }, { pageId: "p1", ink }, 1);

  expect(eventList).toEqual([{ name: "drawing.added", payload: { pageIndex: 1, brush: "highlighter" } }]);
});

it("tracks nothing when the core refused the stroke", async () => {
  const { track, eventList } = recordTrack();

  await expect(commitInk({ commitChange: () => Promise.reject(new Error("no")), track }, { pageId: "p1", ink }, 0)).rejects.toThrow();
  expect(eventList).toEqual([]);
});

it("tracks an erased stroke and a restyled property", async () => {
  const { track, eventList } = recordTrack();

  await eraseInk({ commitChange: accept, track }, { pageId: "p1", objectId: "ink-1" }, 0);
  await restyleInk({ commitChange: accept, track }, { pageId: "p1", objectId: "ink-1", patch: { width: 6 } });

  expect(eventList).toEqual([
    { name: "drawing.erased", payload: { pageIndex: 0 } },
    { name: "drawing.restyled", payload: { property: "width" } },
  ]);
});
