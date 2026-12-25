import { accountAiChoiceHook, askBeforeAi } from "@quintal/ai/client";
import { askOnPhone } from "@quintal/ai/mobile";
import { useSession } from "@capshug/client";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";

export const useAccountAiChoice = accountAiChoiceHook(useIntegrations, useSession);

export function useAiNotice() {
  const { t } = useLanguage();
  const router = useRouter();
  const aiChoice = useAccountAiChoice();

  return async function afterNotice(proceed: () => void) {
    const ask = () =>
      askOnPhone(
        {
          title: t("aiConsent.title"),
          detail: t("aiConsent.detailOnPhone"),
          privacyPolicy: t("aiConsent.privacy"),
          notNow: t("aiConsent.notNow"),
          allow: t("aiConsent.allow"),
        },
        () => router.navigate("/medicines/add/privacy"),
      );
    if (await askBeforeAi(aiChoice, ask)) proceed();
  };
}
