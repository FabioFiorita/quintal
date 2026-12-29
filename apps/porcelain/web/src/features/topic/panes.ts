import { useMediaQuery } from "@quintal/ui/web";
import { createContext, use } from "react";

export const Embedded = createContext<"workspace" | "pane" | undefined>(undefined);

export const Covered = createContext(false);

export const useWide = () => useMediaQuery("(min-width: 900px)");

export function useTwoPanes() {
  const wide = useWide();
  return use(Embedded) !== "pane" && wide;
}
