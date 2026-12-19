import { createContext, use } from "react";
import type { HostInstance } from "react-native";

export type ProblemSpots = Set<HostInstance>;

export const ProblemSpotsContext = createContext<ProblemSpots | null>(null);

export const RevealProblemsContext = createContext<() => Promise<void>>(async () => {});

export function useShowProblems() {
  return use(RevealProblemsContext);
}

export function useProblemSpot(isProblem: boolean) {
  const spots = use(ProblemSpotsContext);
  if (!isProblem || spots === null) return undefined;
  return (node: HostInstance | null) => {
    if (node === null) return;
    spots.add(node);
    return () => {
      spots.delete(node);
    };
  };
}
