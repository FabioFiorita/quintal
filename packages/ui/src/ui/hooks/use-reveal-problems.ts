import { useLayoutEffect, type RefObject } from "react";
import type { HostInstance, ScrollViewInstance } from "react-native";

const roomAboveProblem = 120;

export function useRevealProblems(
  attempt: number,
  scroll: RefObject<ScrollViewInstance | null>,
  content: RefObject<HostInstance | null>,
  spots: ReadonlySet<HostInstance>,
) {
  useLayoutEffect(() => {
    const container = content.current;
    if (attempt === 0 || container === null || spots.size === 0) return;
    let top = Number.POSITIVE_INFINITY;
    let waiting = spots.size;
    const measured = () => {
      waiting -= 1;
      if (waiting > 0 || top === Number.POSITIVE_INFINITY) return;
      scroll.current?.scrollTo({ y: Math.max(top - roomAboveProblem, 0), animated: true });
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
