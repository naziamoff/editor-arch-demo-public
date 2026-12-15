import { describe, expect, it } from "vitest";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { commitNewText, commitOwnTextEdit } from "./commit-text";

const acceptChange = () => Promise.resolve();
const rejectChange = () => Promise.reject(new Error("refused by the core"));

const newText = { pageId: "p1", position: { x: 10, y: 20 }, lineList: ["Hello", "world"], fontSize: 16 };
const ownTextEdit = { ...newText, objectId: "o1", lineList: ["Hi"] };

describe("commitNewText", () => {
  it("tells the host about the committed text once the core accepted it", async () => {
    const { notifyHostAboutEvent, eventList } = recordHostEvents();

    await commitNewText({ commitChange: acceptChange, notifyHostAboutEvent }, newText, 2);

    expect(eventList).toEqual([{ name: "text.added", payload: { pageIndex: 2, length: 11, lineCount: 2 } }]);
  });

  it("tells the host nothing when the core refused the change", async () => {
    const { notifyHostAboutEvent, eventList } = recordHostEvents();

    await expect(commitNewText({ commitChange: rejectChange, notifyHostAboutEvent }, newText, 2)).rejects.toThrow();
    expect(eventList).toEqual([]);
  });
});

describe("commitOwnTextEdit", () => {
  it("tells the host about the edit once the core accepted it", async () => {
    const { notifyHostAboutEvent, eventList } = recordHostEvents();

    await commitOwnTextEdit({ commitChange: acceptChange, notifyHostAboutEvent }, ownTextEdit, 0);

    expect(eventList).toEqual([{ name: "text.edited", payload: { pageIndex: 0, length: 2, origin: "added" } }]);
  });

  it("tells the host nothing when the core refused the change", async () => {
    const { notifyHostAboutEvent, eventList } = recordHostEvents();

    await expect(commitOwnTextEdit({ commitChange: rejectChange, notifyHostAboutEvent }, ownTextEdit, 0)).rejects.toThrow();
    expect(eventList).toEqual([]);
  });
});
