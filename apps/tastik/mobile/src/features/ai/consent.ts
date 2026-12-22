import { askBeforeAi, useAiChoice } from "@quintal/ai/client";
import { askOnPhone } from "@quintal/ai/mobile";
import { useSession } from "@tastik/client";
import { siteOrigin, sitePath } from "@tastik/i18n/site";
import { Linking } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";

export function useAccountAiChoice() {
  const { aiChoice } = useIntegrations();
  const accountId = useSession().data?.account.id;
  return aiChoice(accountId ?? "");
}

export function useAiFeatures() {
  const aiChoice = useAccountAiChoice();
  return useAiChoice(aiChoice)?.enabled === true;
}

export function useAiConsent() {
  const { t, locale } = useLanguage();
  const aiChoice = useAccountAiChoice();

  return async function afterConsent(proceed: () => void) {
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
    const allowed = await askBeforeAi(aiChoice, ask);
    if (allowed) proceed();
    return allowed;
  };
}
