import { useMediaQuery } from "@quintal/ui/web";
import { createContext, use } from "react";

export const Embedded = createContext<"workspace" | "pane" | undefined>(undefined);

export const Covered = createContext(false);

export function useTwoPanes() {
  const wide = useMediaQuery("(min-width: 900px)");
  return use(Embedded) !== "pane" && wide;
}
