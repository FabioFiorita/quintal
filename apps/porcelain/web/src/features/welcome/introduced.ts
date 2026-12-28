import { useKept } from "@/ui/hooks/use-kept.ts";

const answers = ["no", "yes"] as const;

export const useIntroduced = () => useKept("porcelain.introduced", answers);
