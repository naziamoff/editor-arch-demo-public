import { expect, it } from "vitest";
import { recordHostEvents } from "@/shared/events/testing/record-host-events";
import { addDetectedFields } from "./add-detected-fields";
import { detectPlaces, fieldsForPlaces } from "./detect-places";

it("adds the places kept as fields in one change, and tells the host how many, never their names", async () => {
  const placeList = detectPlaces([
    {
      pageId: "page-2",
      objectList: [{ id: "t1", type: "text", text: "Company: ______ Date: ______", position: { x: 0, y: 0 }, fontSize: 10 }],
      boundsById: { t1: { width: 140, height: 12 } },
    },
  ]);
  const typeList: string[] = [];
  const { notifyHostAboutEvent, eventList } = recordHostEvents();
  const commitChange = (kind: { type: string }) => {
    typeList.push(kind.type);

    return Promise.resolve();
  };

  await addDetectedFields({ commitChange, notifyHostAboutEvent }, { fieldList: fieldsForPlaces(placeList.slice(0, 1), []) }, { foundCount: 2 });
  await addDetectedFields({ commitChange, notifyHostAboutEvent }, { fieldList: [] }, { foundCount: 2 });

  expect(typeList).toEqual(["add-detected-fields"]);
  expect(eventList).toEqual([{ name: "detectFields.added", payload: { foundCount: 2, fieldCount: 1, pageCount: 1 } }]);
});
