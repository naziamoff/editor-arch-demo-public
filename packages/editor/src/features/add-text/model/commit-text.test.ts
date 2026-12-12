import { describe, expect, it } from "vitest";
import { recordTrack } from "@/shared/analytics/testing/record-track";
import { commitNewText, commitOwnTextEdit } from "./commit-text";

const acceptChange = () => Promise.resolve();
const rejectChange = () => Promise.reject(new Error("refused by the core"));

const newText = { pageId: "p1", position: { x: 10, y: 20 }, lineList: ["Hello", "world"], fontSize: 16 };
const ownTextEdit = { ...newText, objectId: "o1", lineList: ["Hi"] };

describe("commitNewText", () => {
  it("tracks the committed text once the core accepted it", async () => {
    const { track, eventList } = recordTrack();

    await commitNewText({ commitChange: acceptChange, track }, newText, 2);

    expect(eventList).toEqual([{ name: "text.added", payload: { pageIndex: 2, length: 11, lineCount: 2 } }]);
  });

  it("tracks nothing when the core refused the change", async () => {
    const { track, eventList } = recordTrack();

    await expect(commitNewText({ commitChange: rejectChange, track }, newText, 2)).rejects.toThrow();
    expect(eventList).toEqual([]);
  });
});

describe("commitOwnTextEdit", () => {
  it("tracks the edit once the core accepted it", async () => {
    const { track, eventList } = recordTrack();

    await commitOwnTextEdit({ commitChange: acceptChange, track }, ownTextEdit, 0);

    expect(eventList).toEqual([{ name: "text.edited", payload: { pageIndex: 0, length: 2, origin: "added" } }]);
  });

  it("tracks nothing when the core refused the change", async () => {
    const { track, eventList } = recordTrack();

    await expect(commitOwnTextEdit({ commitChange: rejectChange, track }, ownTextEdit, 0)).rejects.toThrow();
    expect(eventList).toEqual([]);
  });
});
