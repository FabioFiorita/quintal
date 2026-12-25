import {
  accountAiChoiceHook,
  askBeforeAi,
  useAiChoice,
  type AiPermission,
} from "@quintal/ai/client";
import { askOnPhone } from "@quintal/ai/mobile";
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
  const { t, locale } = useLanguage();
  const aiChoice = useAccountAiChoice();

  return async function afterConsent(proceed: (permission: AiPermission) => void) {
    const ask = () =>
      askOnPhone(
        {
          title: t("aiConsent.title"),
          detail: t("aiConsent.detailOnPhone"),
          privacyPolicy: t("aiConsent.privacy"),
          notNow: t("aiConsent.notNow"),
          allow: t("aiConsent.allow"),
        },
        () => void Linking.openURL(new URL(sitePath(locale, "privacy"), siteOrigin).href),
      );
    const permission = await askBeforeAi(aiChoice, ask);
    if (permission) proceed(permission);
    return permission !== undefined;
  };
}
