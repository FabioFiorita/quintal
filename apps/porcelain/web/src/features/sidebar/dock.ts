import { useMediaQuery } from "@quintal/ui/web";
import { useKept } from "@/ui/hooks/use-kept.ts";

export const useSidebarFits = () => useMediaQuery("(min-width: 1180px)");

export function useDock() {
  const [kept, keep] = useKept("porcelain.sidebar", ["open", "closed"]);
  const isOpen = kept === "open";
  return { isOpen, toggle: () => keep(isOpen ? "closed" : "open") };
}
