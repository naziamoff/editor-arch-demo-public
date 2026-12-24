import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { orderWithMoved } from "./page-order";
import { beforePageIdForStep } from "./page-step";

/**
 * Moving pages, by drag or by the arrow keys, must never lose a page or show one twice: the document keeps exactly
 * the pages it had. These properties hold that for any order, any set of pages moved and any place they go.
 */

/** A document's page order: up to 12 distinct pages. */
const orderArb = fc.uniqueArray(fc.integer({ min: 1, max: 40 }).map((n) => `page-${n}`), { minLength: 1, maxLength: 12 });

/** An order, the pages moved (some may not be in it) and where they go: a page of the order, a missing one, or the end. */
const moveArb = orderArb.chain((order) =>
  fc.record({
    order: fc.constant(order),
    movingPageIdList: fc.uniqueArray(fc.oneof(fc.constantFrom(...order), fc.constant("page-missing")), { maxLength: order.length + 1 }),
    beforePageId: fc.oneof(fc.constantFrom(...order), fc.constant("page-missing"), fc.constant(null)),
  }),
);

describe("orderWithMoved", () => {
  it("keeps exactly the pages the order had: none lost, none twice, none added", async () => {
    await fc.assert(
      fc.property(moveArb, ({ order, movingPageIdList, beforePageId }) => {
        const result = orderWithMoved(order, movingPageIdList, beforePageId);

        expect([...result].sort()).toEqual([...order].sort());
      }),
    );
  });

  it("puts the moved pages together, in the order they had", async () => {
    await fc.assert(
      fc.property(moveArb, ({ order, movingPageIdList, beforePageId }) => {
        const movingSet = new Set(movingPageIdList);
        const result = orderWithMoved(order, movingPageIdList, beforePageId);
        const moved = order.filter((pageId) => movingSet.has(pageId));
        const firstIndex = result.findIndex((pageId) => movingSet.has(pageId));

        expect(firstIndex === -1 ? [] : result.slice(firstIndex, firstIndex + moved.length)).toEqual(moved);
      }),
    );
  });

  it("leaves the pages that stay in the order they had", async () => {
    await fc.assert(
      fc.property(moveArb, ({ order, movingPageIdList, beforePageId }) => {
        const movingSet = new Set(movingPageIdList);
        const staying = (list: readonly string[]) => list.filter((pageId) => !movingSet.has(pageId));

        expect(staying(orderWithMoved(order, movingPageIdList, beforePageId))).toEqual(staying(order));
      }),
    );
  });

  it("puts the moved pages right before the first staying page from the place on, or at the end", async () => {
    await fc.assert(
      fc.property(moveArb, ({ order, movingPageIdList, beforePageId }) => {
        const movingSet = new Set(movingPageIdList);
        const result = orderWithMoved(order, movingPageIdList, beforePageId);
        const placeIndex = beforePageId === null ? -1 : order.indexOf(beforePageId);
        const anchor = placeIndex === -1 ? undefined : order.slice(placeIndex).find((pageId) => !movingSet.has(pageId));
        const firstMovedIndex = result.findIndex((pageId) => movingSet.has(pageId));
        const lastMovedIndex = firstMovedIndex === -1 ? -1 : firstMovedIndex + result.filter((pageId) => movingSet.has(pageId)).length - 1;

        if (lastMovedIndex === -1) return;

        expect(result[lastMovedIndex + 1]).toBe(anchor);
      }),
    );
  });
});

describe("beforePageIdForStep", () => {
  /** An order, one of its pages and a step of up to a few places either way. */
  const stepArb = orderArb.chain((order) =>
    fc.record({ order: fc.constant(order), pageId: fc.constantFrom(...order), step: fc.integer({ min: -4, max: 4 }) }),
  );

  it("moves the page exactly `step` places, stopping at the edges", async () => {
    await fc.assert(
      fc.property(stepArb, ({ order, pageId, step }) => {
        const index = order.indexOf(pageId);
        const expectedIndex = Math.min(Math.max(index + step, 0), order.length - 1);
        const beforePageId = beforePageIdForStep(order, pageId, step);

        if (expectedIndex === index) {
          // Already at the edge, or no step at all: there is no move to make.
          expect(beforePageId).toBeUndefined();
          return;
        }

        expect(beforePageId).not.toBeUndefined();
        expect(orderWithMoved(order, [pageId], beforePageId ?? null).indexOf(pageId)).toBe(expectedIndex);
      }),
    );
  });

  it("has no move for a page the order does not have", async () => {
    await fc.assert(
      fc.property(orderArb, fc.integer({ min: -4, max: 4 }), (order, step) => {
        expect(beforePageIdForStep(order, "page-missing", step)).toBeUndefined();
      }),
    );
  });
});
