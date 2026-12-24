import { expect, it } from "vitest";
import type { ChangeKind } from "@editor/document/model/change-kind";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { removePassword, setPassword } from "./protect-with-password";

function recordChanges() {
  const changeList: { type: string; primitiveList: unknown[] }[] = [];
  const commitChange = <T>(kind: ChangeKind<T>, payload: T) => {
    changeList.push({ type: kind.type, primitiveList: kind.toPrimitiveList(payload) });

    return Promise.resolve();
  };

  return { commitChange, changeList };
}

it("sets, changes and removes the password as steps of their own, and never tells the host the password", async () => {
  const { commitChange, changeList } = recordChanges();
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const deps = { commitChange, notifyHostAboutEvent };

  await setPassword(deps, "first", false);
  await setPassword(deps, "second", true);
  await removePassword(deps);

  expect(changeList).toEqual([
    { type: "set-password", primitiveList: [{ kind: "set-password", password: "first" }] },
    { type: "change-password", primitiveList: [{ kind: "set-password", password: "second" }] },
    { type: "remove-password", primitiveList: [{ kind: "set-password", password: null }] },
  ]);
  expect(eventList).toEqual([
    { name: "password.set", payload: { isChange: false } },
    { name: "password.set", payload: { isChange: true } },
    { name: "password.removed", payload: {} },
  ]);
});

it("does nothing with an empty password", async () => {
  const { commitChange, changeList } = recordChanges();
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await setPassword({ commitChange, notifyHostAboutEvent }, "", false);

  expect(changeList).toEqual([]);
  expect(eventList).toEqual([]);
});

it("sends no event when the core refuses the change", async () => {
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const commitChange = () => Promise.reject(new Error("refused"));

  await expect(setPassword({ commitChange, notifyHostAboutEvent }, "first", false)).rejects.toThrow("refused");
  expect(eventList).toEqual([]);
});
