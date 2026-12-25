import { accountAiChoiceHook, useAiChoice } from "@quintal/ai/client";
import { useConsentOnPhone } from "@quintal/ai/mobile";
import { useSession } from "@tastik/client";
import { siteOrigin, sitePath } from "@tastik/i18n/site";
import { Linking } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";

export const useAccountAiChoice = accountAiChoiceHook(useIntegrations, useSession);

export function useAiFeatures() {
  const aiChoice = useAccountAiChoice();
  return useAiChoice(aiChoice)?.enabled === true;
}

export function useAiConsent() {
  const { locale } = useLanguage();
  return useConsentOnPhone(
    useAccountAiChoice(),
    () => void Linking.openURL(new URL(sitePath(locale, "privacy"), siteOrigin).href),
  );
}
