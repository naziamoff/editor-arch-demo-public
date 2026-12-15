import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { commitDate } from "./commit-date";
import { insertDateChange } from "./sign-date-change";

const payload = { pageId: "p1", position: { x: 10, y: 20 }, text: "02.12.2026", fontSize: 14 };

it("puts the date on the page as one text object", () => {
  expect(insertDateChange.toPrimitiveList(payload)).toEqual([
    { kind: "insert-text-object", pageId: "p1", position: { x: 10, y: 20 }, text: "02.12.2026", fontSize: 14 },
  ]);
});

it("tells the host about the date once the core accepted it, with the format but not the date", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await commitDate({ commitChange: () => Promise.resolve(), notifyHostAboutEvent }, payload, { pageIndex: 1, format: "dd.MM.yyyy" });

  expect(eventList).toEqual([{ name: "signDate.committed", payload: { pageIndex: 1, format: "dd.MM.yyyy" } }]);
});

it("tells the host nothing when the core refused the date", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const commitChange = () => Promise.reject(new Error("refused"));

  await expect(commitDate({ commitChange, notifyHostAboutEvent }, payload, { pageIndex: 0, format: "yyyy-MM-dd" })).rejects.toThrow();
  expect(eventList).toEqual([]);
});
