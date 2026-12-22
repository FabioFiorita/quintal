import { useEffectEvent, useLayoutEffect, useRef, type RefObject } from "react";
import type { HostInstance, ScrollViewInstance } from "react-native";

const roomAboveProblem = 120;

export interface FormSizes {
  readonly content: number;
  readonly viewport: number;
}

export function revealOffset(
  problemTop: number,
  { content, viewport }: FormSizes,
  keyboardHeight = 0,
) {
  const end = content - viewport + keyboardHeight;
  if (end <= 0) return undefined;
  return Math.min(Math.max(problemTop - roomAboveProblem, 0), end);
}

export function useRevealProblems(
  attempt: number,
  scroll: RefObject<ScrollViewInstance | null>,
  content: RefObject<HostInstance | null>,
  spots: ReadonlySet<HostInstance>,
  sizes: RefObject<FormSizes>,
  keyboardHeight = 0,
) {
  const laidOutHeight = useRef(0);
  const waitingForLayout = useRef(false);

  function reveal() {
    const container = content.current;
    if (container === null) return;
    let top = Number.POSITIVE_INFINITY;
    let waiting = spots.size;
    const measured = () => {
      waiting -= 1;
      if (waiting > 0 || top === Number.POSITIVE_INFINITY) return;
      const y = revealOffset(top, sizes.current, keyboardHeight);
      if (y !== undefined) scroll.current?.scrollTo({ y, animated: true });
    };
    for (const spot of spots) {
      spot.measureLayout(
        container,
        (_left, y) => {
          top = Math.min(top, y);
          measured();
        },
        measured,
      );
    }
  }

  const attempted = useEffectEvent((count: number) => {
    waitingForLayout.current = false;
    if (count === 0 || spots.size === 0) return;
    if (content.current?.offsetHeight === laidOutHeight.current) reveal();
    else waitingForLayout.current = true;
  });

  useLayoutEffect(() => attempted(attempt), [attempt]);

  return function contentLaidOut() {
    laidOutHeight.current = content.current?.offsetHeight ?? 0;
    const revealing = waitingForLayout.current && spots.size > 0;
    waitingForLayout.current = false;
    if (revealing) reveal();
    return revealing;
  };
}
