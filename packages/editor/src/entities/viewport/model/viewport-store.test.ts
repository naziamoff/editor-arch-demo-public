import { expect, it } from "vitest";
import { createViewportStore, MAX_SCALE, MIN_SCALE } from "./viewport-store";

it("does not zoom in past the maximum scale", () => {
  const store = createViewportStore();

  for (let step = 0; step < 20; step += 1) {
    store.getState().zoomIn();
  }

  expect(store.getState().scale).toBe(MAX_SCALE);
});

it("does not zoom out past the minimum scale", () => {
  const store = createViewportStore();

  for (let step = 0; step < 20; step += 1) {
    store.getState().zoomOut();
  }

  expect(store.getState().scale).toBe(MIN_SCALE);
});
