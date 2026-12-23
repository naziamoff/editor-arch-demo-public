import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import type { ChangeKind } from "@editor/document/model/change-kind";
import { clearForm, fillFormField, pickRadioButton } from "./fill-form-field";
import { fillStopList } from "./fill-stops";
import { testField } from "./test-field";

function recordChanges() {
  const primitiveList: unknown[] = [];
  const typeList: string[] = [];
  const commitChange = <T>(kind: ChangeKind<T>, payload: T) => {
    typeList.push(kind.type);
    primitiveList.push(...kind.toPrimitiveList(payload));

    return Promise.resolve();
  };

  return { commitChange, primitiveList, typeList };
}

it("fills one field as one change, and tells the host of what kind, never what", async () => {
  const { commitChange, primitiveList } = recordChanges();
  const { notifyHostAboutEvent, eventList } = recordHostEvents();

  await fillFormField({ commitChange, notifyHostAboutEvent }, { pageId: "page-1", field: testField("f1") }, { value: "Ferrow" });
  await fillFormField({ commitChange, notifyHostAboutEvent }, { pageId: "page-1", field: testField("f1") }, { value: "" });

  expect(primitiveList[0]).toEqual({ kind: "patch-mark-object", pageId: "page-1", objectId: "f1", markType: "form-field", patch: { value: "Ferrow" } });
  expect(eventList).toEqual([
    { name: "fillIn.fieldFilled", payload: { fieldKind: "text", isEmpty: false } },
    { name: "fillIn.fieldFilled", payload: { fieldKind: "text", isEmpty: true } },
  ]);
});

it("picks a radio button and unpicks the others of its group, across pages, in one change", async () => {
  const { commitChange, primitiveList, typeList } = recordChanges();
  const { notifyHostAboutEvent } = recordHostEvents();
  const yes = testField("yes", { fieldKind: "radio", radioGroup: 1, checked: true });
  const no = testField("no", { fieldKind: "radio", radioGroup: 1, position: { x: 60, y: 200 } });
  const [stop] = fillStopList(["page-1", "page-2"], (pageId) => (pageId === "page-1" ? [yes] : [no]));

  await pickRadioButton({ commitChange, notifyHostAboutEvent }, stop!, { pageId: "page-2", field: no });

  expect(typeList).toEqual(["fill-form-field"]);
  expect(primitiveList).toEqual([
    { kind: "patch-mark-object", pageId: "page-1", objectId: "yes", markType: "form-field", patch: { checked: false } },
    { kind: "patch-mark-object", pageId: "page-2", objectId: "no", markType: "form-field", patch: { checked: true } },
  ]);
});

it("clears only what is filled in, as one change, and does nothing when nothing is", async () => {
  const { commitChange, primitiveList, typeList } = recordChanges();
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const stopList = fillStopList(["page-1"], () => [testField("empty"), testField("full", { value: "x", position: { x: 60, y: 300 } })]);

  await clearForm({ commitChange, notifyHostAboutEvent }, stopList);
  await clearForm({ commitChange, notifyHostAboutEvent }, fillStopList(["page-1"], () => [testField("empty")]));

  expect(typeList).toEqual(["clear-form"]);
  expect(primitiveList).toEqual([
    { kind: "patch-mark-object", pageId: "page-1", objectId: "full", markType: "form-field", patch: { value: "", checked: false, signature: null } },
  ]);
  expect(eventList).toEqual([{ name: "fillIn.formCleared", payload: { fieldCount: 1 } }]);
});
