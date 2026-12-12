import { expect, it } from "vitest";
import { createPagePaintTracker } from "./page-paint-tracker";

async function isSettled(promise: Promise<void>): Promise<boolean> {
  let settled = false;

  void promise.then(() => {
    settled = true;
  });
  await Promise.resolve();
  await Promise.resolve();

  return settled;
}

it("resolves immediately when the page already painted that revision or a later one", async () => {
  const tracker = createPagePaintTracker();

  tracker.markPainted("page-1", 3);

  expect(await isSettled(tracker.waitForPaint("page-1", 2))).toBe(true);
  expect(await isSettled(tracker.waitForPaint("page-1", 3))).toBe(true);
});

it("waits until the page paints the requested revision", async () => {
  const tracker = createPagePaintTracker();
  const wait = tracker.waitForPaint("page-1", 2);

  tracker.markPainted("page-1", 1);

  expect(await isSettled(wait)).toBe(false);

  tracker.markPainted("page-1", 2);

  expect(await isSettled(wait)).toBe(true);
});

it("resolves a wait when a newer revision paints first", async () => {
  const tracker = createPagePaintTracker();
  const wait = tracker.waitForPaint("page-1", 1);

  tracker.markPainted("page-1", 2);

  expect(await isSettled(wait)).toBe(true);
});

it("keeps pages independent", async () => {
  const tracker = createPagePaintTracker();
  const wait = tracker.waitForPaint("page-2", 1);

  tracker.markPainted("page-1", 5);

  expect(await isSettled(wait)).toBe(false);
});

it("never moves a page's painted revision backwards", async () => {
  const tracker = createPagePaintTracker();

  tracker.markPainted("page-1", 4);
  tracker.markPainted("page-1", 2);

  expect(await isSettled(tracker.waitForPaint("page-1", 4))).toBe(true);
});
