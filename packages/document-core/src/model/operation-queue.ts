export interface OperationQueue {
  /**
   * Starts `operation` within this call when none is running, otherwise once those asked for before it are over.
   * Settles as the operation does; one that rejects does not stop the next.
   */
  run<TResult>(operation: () => Promise<TResult>): Promise<TResult>;
  /** Rejects every `run` that has not settled, the one running included, and never starts those still waiting. */
  stop(reason: unknown): void;
}

/** Runs asynchronous operations one at a time, in the order they were asked for. */
export function createOperationQueue(): OperationQueue {
  const waitingList: (() => void)[] = [];
  const rejectUnsettledSet = new Set<(reason: unknown) => void>();
  let isRunning = false;

  const startNext = () => {
    const start = waitingList.shift();

    isRunning = start !== undefined;
    start?.();
  };

  return {
    run: (operation) =>
      new Promise((resolve, reject) => {
        const finish = (settle: () => void) => {
          rejectUnsettledSet.delete(reject);
          settle();
          startNext();
        };

        rejectUnsettledSet.add(reject);
        waitingList.push(() => {
          operation().then(
            (result) => finish(() => resolve(result)),
            (error: unknown) => finish(() => reject(error)),
          );
        });

        if (!isRunning) startNext();
      }),
    stop: (reason) => {
      waitingList.length = 0;
      rejectUnsettledSet.forEach((reject) => reject(reason));
    },
  };
}
