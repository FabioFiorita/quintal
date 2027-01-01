import { useMediaQuery } from "@quintal/ui/web";
import { keepIn, useKept } from "@/ui/hooks/use-kept.ts";

export const useSidebarFits = () => useMediaQuery("(min-width: 1180px)");

const key = "porcelain.sidebar";

export const openDock = () => keepIn(key, "open");

export function useDock() {
  const [kept, keep] = useKept(key, ["open", "closed"]);
  const isOpen = kept === "open";
  return { isOpen, toggle: () => keep(isOpen ? "closed" : "open") };
}
