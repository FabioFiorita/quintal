import { askBeforeAi, useAiChoice } from "@quintal/ai/client";
import { askOnPhone } from "@quintal/ai/mobile";
import { siteOrigin, sitePath } from "@tastik/i18n/site";
import { Linking } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";

export function useAiFeatures() {
  const { aiChoice } = useIntegrations();
  return useAiChoice(aiChoice)?.enabled === true;
}

export function useAiConsent() {
  const { t, locale } = useLanguage();
  const { aiChoice } = useIntegrations();

  return async function afterConsent(proceed: () => void) {
    const ask = () =>
      askOnPhone(
        {
          title: t("aiConsent.title"),
          detail: t("aiConsent.detail"),
          privacyPolicy: t("aiConsent.privacy"),
          notNow: t("aiConsent.notNow"),
          allow: t("aiConsent.allow"),
        },
        () => void Linking.openURL(new URL(sitePath(locale, "privacy"), siteOrigin).href),
      );
    if (await askBeforeAi(aiChoice, ask)) proceed();
  };
}
