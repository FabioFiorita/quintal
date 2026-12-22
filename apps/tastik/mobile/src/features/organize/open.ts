import { organizeRun } from "@tastik/client";
import { limits, type ListDetail } from "@tastik/contracts";
import { numbers } from "@tastik/i18n";
import { useRouter } from "expo-router";
import { Alert } from "react-native";
import { useLanguage } from "../../ui/index.ts";
import { useAiConsent, useAiFeatures } from "../ai/consent.ts";

export function useOpenOrganize(detail: ListDetail | undefined) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const afterConsent = useAiConsent();
  const aiFeatures = useAiFeatures();
  if (!aiFeatures || !detail) return undefined;

  return function openOrganize(itemId?: string) {
    const number = numbers(locale);
    const { items, requests, onlyFirst } = organizeRun(detail, itemId);
    const path = `/lists/${detail.id}/organize` as const;
    const open = () => router.navigate(itemId === undefined ? path : `${path}?item=${itemId}`);
    const start = () => void afterConsent(open);
    if (requests === 0) open();
    else if (requests === 1) start();
    else {
      Alert.alert(
        t(onlyFirst ? "organize.confirmFirst" : "organize.confirmTitle", {
          number: number(items.length),
        }),
        t("organize.confirmDetail", {
          requests: number(requests),
          limit: number(limits.aiRequestsPerMonth),
        }),
        [
          { text: t("list.cancel"), style: "cancel" },
          { text: t("capture.organize"), onPress: start },
        ],
      );
    }
  };
}
