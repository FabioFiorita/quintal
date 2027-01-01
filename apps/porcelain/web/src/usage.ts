import { keptIn, useKept } from "./ui/hooks/use-kept.ts";

const key = "porcelain.usage";
const choices = ["on", "off"] as const;

export const sharesUsage = () => keptIn(key, choices) === "on";

export function useSharesUsage() {
  const [kept, keep] = useKept(key, choices);
  return [kept === "on", (on: boolean) => keep(on ? "on" : "off")] as const;
}
