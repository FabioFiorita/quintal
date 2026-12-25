import { useKeptOnDevice } from "@quintal/api/client";
import type { AiChoiceOnDevice } from "./choice.ts";
import type { AiChoices } from "./choices.ts";

export function useAiChoice(choice: AiChoiceOnDevice) {
  return useKeptOnDevice(choice);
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
