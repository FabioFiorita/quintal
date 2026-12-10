import { askBeforeAi } from "@quintal/ai/client";
import { askOnPhone } from "@quintal/ai/mobile";
import { useRouter } from "expo-router";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";

export function useAiNotice() {
  const { t } = useLanguage();
  const router = useRouter();
  const { aiChoice, appleModel } = useIntegrations();

  return async function afterNotice(proceed: () => void) {
    const ask = async () => {
      const withApple = await appleModel.isAvailable();
      return askOnPhone(
        {
          title: t(withApple ? "aiNotice.titleWithApple" : "aiNotice.title"),
          detail: t(withApple ? "aiNotice.detailWithApple" : "aiNotice.detail"),
          privacyPolicy: t("aiNotice.privacy"),
          notNow: t("aiNotice.notNow"),
          allow: t("aiNotice.allow"),
        },
        () => router.navigate("/medicines/add/privacy"),
      );
    };
    if (await askBeforeAi(aiChoice, ask)) proceed();
  };
}
