import { useRouter } from "expo-router";
import { Alert } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import { useLanguage } from "../../ui/index.ts";

export function useAiNotice() {
  const { t } = useLanguage();
  const router = useRouter();
  const { firstRun } = useIntegrations();

  return async function afterNotice(proceed: () => void) {
    if (await firstRun.aiNoticeSeen().catch(() => false)) {
      proceed();
      return;
    }
    Alert.alert(t("aiNotice.title"), t("aiNotice.detail"), [
      { text: t("aiNotice.privacy"), onPress: () => router.navigate("/medicines/add/privacy") },
      { text: t("account.cancel"), style: "cancel" },
      {
        text: t("aiNotice.continue"),
        onPress: () => {
          void firstRun.markAiNoticeSeen();
          proceed();
        },
      },
    ]);
  };
}
