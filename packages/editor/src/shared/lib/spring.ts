export interface Spring {
  /** How long the motion reads, roughly: the spring's period. */
  durationMs: number;
  /** 0 comes to rest without passing the target; more passes it and comes back. Under 1. */
  bounce: number;
}

const FRAME_MS = 1000 / 60;
const REST_DISTANCE = 0.5;
const REST_SPEED = 0.02;
const LONGEST_MS = 2000;

/**
 * The distance from the target, frame by frame, of something let go `offset` px away and moving at `velocity`
 * px/ms (positive away from the target on the same axis). The first value is `offset`, the last is 0. Played as
 * linear keyframes, it is the spring without a library.
 */
export function springOffsetList(offset: number, velocity: number, { durationMs, bounce }: Spring): number[] {
  const damping = 1 - bounce;
  const angular = (2 * Math.PI) / durationMs;
  const offsetAt = (time: number) => {
    const decay = Math.exp(-damping * angular * time);

    if (damping >= 1) return decay * (offset + (velocity + angular * offset) * time);

    const dampedAngular = angular * Math.sqrt(1 - damping * damping);

    return (
      decay *
      (offset * Math.cos(dampedAngular * time) + ((velocity + damping * angular * offset) / dampedAngular) * Math.sin(dampedAngular * time))
    );
  };
  const offsetList = [offset];

  for (let time = FRAME_MS; time < LONGEST_MS; time += FRAME_MS) {
    const current = offsetAt(time);
    const speed = Math.abs(offsetAt(time + 1) - current);

    if (Math.abs(current) < REST_DISTANCE && speed < REST_SPEED) break;

    offsetList.push(current);
  }

  offsetList.push(0);

  return offsetList;
}

/** Keyframes for a box let go at `offset` from its place, both axes on one clock, and how long they play. */
export function springKeyframes(
  offset: { x: number; y: number },
  velocity: { x: number; y: number },
  spring: Spring,
): { keyframeList: Keyframe[]; durationMs: number } {
  const xList = springOffsetList(offset.x, velocity.x, spring);
  const yList = springOffsetList(offset.y, velocity.y, spring);
  const frameCount = Math.max(xList.length, yList.length);
  const keyframeList = Array.from({ length: frameCount }, (_, index) => ({
    transform: `translate(${xList[index] ?? 0}px, ${yList[index] ?? 0}px)`,
  }));

  return { keyframeList, durationMs: (frameCount - 1) * FRAME_MS };
}
