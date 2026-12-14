import { expect, it } from "vitest";
import { createFunctionalStore } from "./functional-store";

it("starts in Edit, with Edit already opened and no hint", () => {
  const { activeFunctionalId, openedFunctionalIdList, hintFunctionalId } = createFunctionalStore().getState();

  expect({ activeFunctionalId, openedFunctionalIdList, hintFunctionalId }).toEqual({
    activeFunctionalId: "edit",
    openedFunctionalIdList: ["edit"],
    hintFunctionalId: null,
  });
});

it("shows a block's hint on its first visit only", () => {
  const store = createFunctionalStore();

  store.getState().switchFunctional("sign", { hasHint: true });
  expect(store.getState().hintFunctionalId).toBe("sign");

  store.getState().switchFunctional("edit", { hasHint: false });
  expect(store.getState().hintFunctionalId).toBeNull();

  store.getState().switchFunctional("sign", { hasHint: true });
  expect(store.getState()).toMatchObject({ activeFunctionalId: "sign", hintFunctionalId: null, openedFunctionalIdList: ["edit", "sign"] });
});

it("closes the hint when asked", () => {
  const store = createFunctionalStore();

  store.getState().switchFunctional("sign", { hasHint: true });
  store.getState().dismissHint();

  expect(store.getState().hintFunctionalId).toBeNull();
});

it("leaves the state alone when the block is already active", () => {
  const store = createFunctionalStore();
  const before = store.getState();

  store.getState().switchFunctional("edit", { hasHint: false });

  expect(store.getState()).toBe(before);
});
