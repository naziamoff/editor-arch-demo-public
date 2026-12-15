import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { DEFAULT_DRAW_SETTINGS } from "../config/draw-config";
import { buildInkFields } from "./build-stroke";
import { commitInk, eraseInk, restyleInk } from "./commit-ink";

const ink = buildInkFields("highlighter", DEFAULT_DRAW_SETTINGS, [{ x: 0, y: 0 }, { x: 20, y: 5 }]);
const accept = () => Promise.resolve();

it("tells the host about a stroke once the core accepted it, with its brush but not its colour", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await commitInk({ commitChange: accept, notifyHostAboutEvent }, { pageId: "p1", ink }, 1);

  expect(eventList).toEqual([{ name: "drawing.added", payload: { pageIndex: 1, brush: "highlighter" } }]);
});

it("tells the host nothing when the core refused the stroke", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await expect(commitInk({ commitChange: () => Promise.reject(new Error("no")), notifyHostAboutEvent }, { pageId: "p1", ink }, 0)).rejects.toThrow();
  expect(eventList).toEqual([]);
});

it("tells the host about an erased stroke and a restyled property", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await eraseInk({ commitChange: accept, notifyHostAboutEvent }, { pageId: "p1", objectId: "ink-1" }, 0);
  await restyleInk({ commitChange: accept, notifyHostAboutEvent }, { pageId: "p1", objectId: "ink-1", patch: { width: 6 } });

  expect(eventList).toEqual([
    { name: "drawing.erased", payload: { pageIndex: 0 } },
    { name: "drawing.restyled", payload: { property: "width" } },
  ]);
});
