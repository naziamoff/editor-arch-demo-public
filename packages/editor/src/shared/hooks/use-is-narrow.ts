import { useEffect, useState, type RefObject } from "react";

export function useIsNarrow(elementRef: RefObject<HTMLElement | null>, maxWidth: number): boolean {
  const [isNarrow, setIsNarrow] = useState(false);

  useEffect(() => {
    const element = elementRef.current;

    if (element === null) {
      return;
    }

    const observer = new ResizeObserver(([entry]) => {
      if (entry !== undefined) {
        setIsNarrow(entry.contentRect.width <= maxWidth);
      }
    });

    observer.observe(element);

    return () => observer.disconnect();
  }, [elementRef, maxWidth]);

  return isNarrow;
}
