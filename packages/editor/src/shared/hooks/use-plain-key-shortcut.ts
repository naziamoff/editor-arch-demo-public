import { useEffect, useRef } from "react";
import { isTextEntryTag } from "../lib/is-text-entry-tag";

/**
 * Calls `onPress` when one of `keyList` is pressed alone, without ⌘, Ctrl, Alt or Shift, and not into a field the user
 * types in. Listens only while `isOn`.
 */
export function usePlainKeyShortcut(keyList: readonly string[], onPress: () => void, isOn = true): void {
  const onPressRef = useRef(onPress);

  onPressRef.current = onPress;

  const keys = keyList.join("\n");

  useEffect(() => {
    if (!isOn) return;

    const keySet = new Set(keys.split("\n"));
    const handleKeyDown = (event: KeyboardEvent) => {
      const targetTagName = event.target instanceof HTMLElement ? event.target.tagName : null;

      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey || event.repeat) return;
      if (!keySet.has(event.key) || isTextEntryTag(targetTagName)) return;

      event.preventDefault();
      onPressRef.current();
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [keys, isOn]);
}
