import { useLayoutEffect, type RefObject } from "react";
import type { HostInstance, ScrollViewInstance } from "react-native";

const roomAboveProblem = 120;

export interface FormSizes {
  readonly content: number;
  readonly viewport: number;
}

export function revealOffset(problemTop: number, { content, viewport }: FormSizes, hiddenTop = 0) {
  const end = content - viewport;
  if (end <= -hiddenTop) return undefined;
  return Math.min(Math.max(problemTop - roomAboveProblem, 0) - hiddenTop, end);
}

export function useRevealProblems(
  attempt: number,
  scroll: RefObject<ScrollViewInstance | null>,
  content: RefObject<HostInstance | null>,
  spots: ReadonlySet<HostInstance>,
  sizes: RefObject<FormSizes>,
  hiddenTop = 0,
) {
  useLayoutEffect(() => {
    const container = content.current;
    if (attempt === 0 || container === null || spots.size === 0) return;
    let top = Number.POSITIVE_INFINITY;
    let waiting = spots.size;
    const measured = () => {
      waiting -= 1;
      if (waiting > 0 || top === Number.POSITIVE_INFINITY) return;
      const y = revealOffset(top, sizes.current, hiddenTop);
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
  }, [attempt]);
}
