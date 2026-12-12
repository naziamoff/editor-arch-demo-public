import { expect, it } from "vitest";
import { createToolStore } from "./tool-store";

it("makes the requested tool active", () => {
  const store = createToolStore();

  store.getState().activateTool("add-text");

  expect(store.getState().activeToolId).toBe("add-text");
});

it("gives every mounted editor its own state", () => {
  const firstStore = createToolStore();
  const secondStore = createToolStore();

  firstStore.getState().activateTool("add-text");

  expect(secondStore.getState().activeToolId).toBeNull();
});

it("remembers the last mode used in a tool group after the tool is switched off", () => {
  const store = createToolStore();

  store.getState().activateTool("highlight-area", "highlight");
  store.getState().deactivateTool();

  expect(store.getState().lastToolIdByGroup.highlight).toBe("highlight-area");
});
