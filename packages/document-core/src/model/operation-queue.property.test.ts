import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { createOperationQueue } from "./operation-queue";

/**
 * The queue's promise, whatever the operations do: they run one at a time in the order they were given, each caller
 * gets its own operation's end, and stopping lets everyone go. `fc.scheduler()` says when an operation ends. Whether
 * a run has settled is read after a turn of the event loop, never awaited, so one that hangs fails at once.
 */

type Outcome = { state: "running" } | { state: "resolved"; value: unknown } | { state: "rejected"; cause: unknown };

function microtasksDone(): Promise<void> {
  return new Promise((resolve) => {
    setImmediate(resolve);
  });
}

function watch(run: Promise<unknown>): { outcome: Outcome } {
  const watched: { outcome: Outcome } = { outcome: { state: "running" } };

  run.then(
    (value) => {
      watched.outcome = { state: "resolved", value };
    },
    (cause: unknown) => {
      watched.outcome = { state: "rejected", cause };
    },
  );

  return watched;
}

/** An operation the test ends. */
function openOperation() {
  let resolve: (value: string) => void = () => undefined;
  let reject: (cause: unknown) => void = () => undefined;
  let startCount = 0;
  const ended = new Promise<string>((onResolve, onReject) => {
    resolve = onResolve;
    reject = onReject;
  });

  return {
    operation: () => {
      startCount += 1;

      return ended;
    },
    startCount: () => startCount,
    resolve,
    reject,
  };
}

/** Operations by whether each fails, each given to the queue after up to two of the earlier ones have ended. */
const planListArb = fc.array(fc.record({ fails: fc.boolean(), finishFirst: fc.nat({ max: 2 }) }), { minLength: 1, maxLength: 8 });

async function giveInTurn(planList: readonly { fails: boolean; finishFirst: number }[], scheduler: fc.Scheduler) {
  const queue = createOperationQueue();
  const eventList: string[] = [];
  const watchedList: { outcome: Outcome }[] = [];

  for (const [index, { fails, finishFirst }] of planList.entries()) {
    await finishSome(scheduler, finishFirst);
    watchedList.push(
      watch(
        queue.run(async () => {
          eventList.push(`start ${index}`);
          await scheduler.schedule(Promise.resolve());
          eventList.push(`end ${index}`);
          if (fails) throw `cause ${index}`;

          return `value ${index}`;
        }),
      ),
    );
  }

  return { queue, eventList, watchedList };
}

async function finishSome(scheduler: fc.Scheduler, count: number): Promise<void> {
  for (let i = 0; i < count; i++) {
    if (scheduler.count() > 0) await scheduler.waitNext(1);
    await microtasksDone();
  }
}

async function finishAll(scheduler: fc.Scheduler): Promise<void> {
  await microtasksDone();
  while (scheduler.count() > 0) {
    await scheduler.waitIdle();
    await microtasksDone();
  }
}

describe("operations given to the queue", () => {
  it("run one at a time in the order they were given, and each run ends as its operation did", async () => {
    await fc.assert(
      fc.asyncProperty(fc.scheduler(), planListArb, async (scheduler, planList) => {
        const { eventList, watchedList } = await giveInTurn(planList, scheduler);

        await finishAll(scheduler);

        expect(eventList).toEqual(planList.flatMap((_plan, index) => [`start ${index}`, `end ${index}`]));
        expect(watchedList.map(({ outcome }) => outcome)).toEqual(
          planList.map(({ fails }, index) => (fails ? { state: "rejected", cause: `cause ${index}` } : { state: "resolved", value: `value ${index}` })),
        );
      }),
    );
  });

  it("all settle at once when it stops, the ended ones as they were, and none starts afterwards", async () => {
    await fc.assert(
      fc.asyncProperty(fc.scheduler(), planListArb, fc.nat({ max: 3 }), async (scheduler, planList, finishBeforeStop) => {
        const { queue, eventList, watchedList } = await giveInTurn(planList, scheduler);

        await finishSome(scheduler, finishBeforeStop);
        await microtasksDone();

        const outcomeList = watchedList.map(({ outcome }) => outcome);
        const startedList = eventList.filter((event) => event.startsWith("start"));
        const reason = new Error("stopped");

        queue.stop(reason);
        await microtasksDone();

        const expectedList = outcomeList.map((outcome) => (outcome.state === "running" ? { state: "rejected", cause: reason } : outcome));

        expect(watchedList.map(({ outcome }) => outcome)).toEqual(expectedList);

        // The operation that was running ends only now: too late to change anything.
        await finishAll(scheduler);

        expect(watchedList.map(({ outcome }) => outcome)).toEqual(expectedList);
        expect(eventList.filter((event) => event.startsWith("start"))).toEqual(startedList);
      }),
    );
  });
});

describe("one operation after another", () => {
  it("starts within the call when nothing runs, also right after one resolved and one rejected", async () => {
    const queue = createOperationQueue();
    const [first, second, third] = [openOperation(), openOperation(), openOperation()];
    const firstRun = queue.run(first.operation);

    expect(first.startCount()).toBe(1);

    first.resolve("done");
    await firstRun;

    const secondRun = queue.run(second.operation);

    expect(second.startCount()).toBe(1);

    second.reject("refused");
    await secondRun.catch(() => undefined);
    void queue.run(third.operation);

    expect(third.startCount()).toBe(1);
  });

  it("starts the waiting one only after the running one is refused, and the refusal goes to its own caller only", async () => {
    const queue = createOperationQueue();
    const [first, second] = [openOperation(), openOperation()];
    const cause = new Error("refused");
    const firstRun = watch(queue.run(first.operation));
    const secondRun = watch(queue.run(second.operation));

    await microtasksDone();

    expect(second.startCount()).toBe(0);

    first.reject(cause);
    second.resolve("done");
    await microtasksDone();

    expect(second.startCount()).toBe(1);
    expect([firstRun.outcome, secondRun.outcome]).toEqual([
      { state: "rejected", cause },
      { state: "resolved", value: "done" },
    ]);
  });

  it("lets go of an operation that never ends, and of the one behind it, when it stops", async () => {
    const queue = createOperationQueue();
    const [endless, waiting] = [openOperation(), openOperation()];
    const reason = new Error("stopped");
    const runList = [watch(queue.run(endless.operation)), watch(queue.run(waiting.operation))];

    queue.stop(reason);
    await microtasksDone();

    expect(runList.map(({ outcome }) => outcome)).toEqual([
      { state: "rejected", cause: reason },
      { state: "rejected", cause: reason },
    ]);
    expect(waiting.startCount()).toBe(0);
  });
});
