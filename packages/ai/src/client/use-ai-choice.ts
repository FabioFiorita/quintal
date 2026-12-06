import { useSyncExternalStore } from "react";
import type { AiChoice, AiChoiceOnDevice } from "./choice.ts";

export function useAiChoice(choice: AiChoiceOnDevice): AiChoice | undefined {
  return useSyncExternalStore(choice.subscribe, choice.current, choice.current);
}
