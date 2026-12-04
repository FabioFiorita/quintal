import { createContext, use } from "react";
import type { HostInstance } from "react-native";

export type ProblemSpots = Set<HostInstance>;

export const ProblemSpotsContext = createContext<ProblemSpots | null>(null);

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
