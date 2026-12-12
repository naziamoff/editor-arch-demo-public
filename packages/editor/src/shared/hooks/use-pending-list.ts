import { useCallback, useRef, useState } from "react";

export interface PendingEntry<TItem> {
  key: number;
  item: TItem;
}

/** Keeps each item in the list until its promise settles, either way. */
export function usePendingList<TItem>(): [PendingEntry<TItem>[], (item: TItem, promise: Promise<unknown>) => void] {
  const [entryList, setEntryList] = useState<PendingEntry<TItem>[]>([]);
  const nextKeyRef = useRef(0);

  const hold = useCallback((item: TItem, promise: Promise<unknown>) => {
    const key = nextKeyRef.current++;
    const release = () => setEntryList((list) => list.filter((entry) => entry.key !== key));

    setEntryList((list) => [...list, { key, item }]);
    promise.then(release, release);
  }, []);

  return [entryList, hold];
}
