import { useCallback, useRef, useState } from "react";
import type { Painted } from "../model/submit-change";

export interface PendingEntry<TItem> {
  key: number;
  item: TItem;
}

/**
 * Keeps each item, a preview of a change, until the change is painted or refused. It takes only a promise that
 * resolves with `Painted`, so the change has to go through `useSubmitChangeAndWaitForPaint`: with `useSubmitChange`
 * the preview would go before the canvas shows the change.
 */
export function usePendingList<TItem>(): [PendingEntry<TItem>[], (item: TItem, painted: Promise<Painted>) => void] {
  const [entryList, setEntryList] = useState<PendingEntry<TItem>[]>([]);
  const nextKeyRef = useRef(0);

  const hold = useCallback((item: TItem, painted: Promise<Painted>) => {
    const key = nextKeyRef.current++;
    const release = () => setEntryList((list) => list.filter((entry) => entry.key !== key));

    setEntryList((list) => [...list, { key, item }]);
    painted.then(release, release);
  }, []);

  return [entryList, hold];
}
