import { expect, it } from "vitest";
import type { SignatureDrawing } from "@editor/document/model/primitive";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { commitSignature } from "./commit-signature";
import { insertSignatureChange } from "./signature-change";

const drawing: SignatureDrawing = { width: 100, height: 25, color: "#15161b", strokeList: [{ pointList: [{ x: 0, y: 0 }], width: 3 }], outlineList: [] };
const box = { position: { x: 10, y: 20 }, width: 176, height: 44 };

it("places the signature as one mark: one undo step", () => {
  expect(insertSignatureChange.toPrimitiveList({ pageId: "p1", signature: { ...box, role: "signature", drawing } })).toEqual([
    { kind: "insert-mark-object", pageId: "p1", mark: { type: "signature", ...box, role: "signature", drawing } },
  ]);
});

it("tells the host about how the signature was made once the core accepted it", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const committed: unknown[] = [];

  await commitSignature(
    { commitChange: async (_kind, payload) => void committed.push(payload), notifyHostAboutEvent },
    { pageId: "p1", box, drawing },
    { pageIndex: 0, source: "type" },
  );

  expect(committed).toEqual([{ pageId: "p1", signature: { ...box, role: "signature", drawing } }]);
  expect(eventList).toEqual([{ name: "signSignature.committed", payload: { pageIndex: 0, source: "type" } }]);
});

it("tells the host nothing when the core refused the signature", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await expect(
    commitSignature({ commitChange: () => Promise.reject(new Error("refused")), notifyHostAboutEvent }, { pageId: "p1", box, drawing }, { pageIndex: 0, source: "draw" }),
  ).rejects.toThrow();
  expect(eventList).toEqual([]);
});
