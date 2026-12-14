import { useEffect, useLayoutEffect, useRef, useState } from "react";

/** The old tools fade out for this long before the new ones are drawn. */
const FADE_OUT_MS = 60;
/** The new tools rise in (150 ms after a 40 ms pause) while the capsule glides to its new width. */
const SWAP_IN_MS = 200;
const GLIDE_MS = 190;
const GLIDE_EASING = "cubic-bezier(.77,0,.175,1)";

export type ToolSwapPhase = "idle" | "out" | "in";

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Shows a change of the toolbar's content as a swap: what `value` was keeps showing while it fades out, then the new
 * content is drawn and fades in, and the capsule glides from its old width to the new one (a Web Animation of the
 * width, so nothing else is laid out again). With reduced motion the fade stays and the width changes at once.
 */
export function useToolSwap<TValue>(value: TValue) {
  const [shownValue, setShownValue] = useState(value);
  const [phase, setPhase] = useState<ToolSwapPhase>("idle");
  const capsuleRef = useRef<HTMLDivElement>(null);
  const startWidthRef = useRef<number | null>(null);
  const glideRef = useRef<Animation | null>(null);

  useEffect(() => {
    if (value === shownValue) return;

    glideRef.current?.cancel();
    startWidthRef.current = capsuleRef.current?.offsetWidth ?? null;
    setPhase("out");

    const timer = window.setTimeout(() => {
      setShownValue(value);
      setPhase("in");
    }, FADE_OUT_MS);

    return () => window.clearTimeout(timer);
  }, [value, shownValue]);

  useLayoutEffect(() => {
    if (phase !== "in") return;

    const capsule = capsuleRef.current;
    const startWidth = startWidthRef.current;

    if (capsule !== null && startWidth !== null && typeof capsule.animate === "function" && !prefersReducedMotion()) {
      const endWidth = capsule.offsetWidth;

      if (Math.abs(endWidth - startWidth) > 1) {
        glideRef.current = capsule.animate([{ width: `${startWidth}px` }, { width: `${endWidth}px` }], {
          duration: GLIDE_MS,
          easing: GLIDE_EASING,
        });
      }
    }

    const timer = window.setTimeout(() => setPhase("idle"), SWAP_IN_MS);

    return () => window.clearTimeout(timer);
  }, [phase]);

  useEffect(() => () => glideRef.current?.cancel(), []);

  return { shownValue, phase, capsuleRef };
}
