import { useSession } from "@capshug/client";
import { accountAiChoiceHook } from "@quintal/ai/client";
import { useConsentOnPhone } from "@quintal/ai/mobile";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";

export const useAccountAiChoice = accountAiChoiceHook(useIntegrations, useSession);

export function useAiConsent() {
  const router = useRouter();
  return useConsentOnPhone(useAccountAiChoice(), () => router.navigate("/medicines/add/privacy"));
}
