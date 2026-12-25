import { useSyncExternalStore } from "react";
import type { AiChoice, AiChoiceOnDevice } from "./choice.ts";
import type { AiChoices } from "./choices.ts";

export function useAiChoice(choice: AiChoiceOnDevice): AiChoice | undefined {
  return useSyncExternalStore(choice.subscribe, choice.current, choice.current);
}

export function accountAiChoiceHook(
  useChoices: () => { readonly aiChoice: AiChoices },
  useSession: () => { readonly data?: { readonly account: { readonly id: string } } | null },
) {
  return function useAccountAiChoice(): AiChoiceOnDevice {
    const { aiChoice } = useChoices();
    return aiChoice(useSession().data?.account.id);
  };
}
