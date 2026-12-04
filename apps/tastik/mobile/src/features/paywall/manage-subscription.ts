import { useSubscriptionManagement } from "@tastik/client";
import { Linking } from "react-native";
import { useLanguage } from "../../ui/index.ts";

export function useManageSubscription() {
  const { t } = useLanguage();
  const management = useSubscriptionManagement().data;
  const url = management?.url ?? null;
  const renewal = management?.renews
    ? t(management.store === "web" ? "deleteAccount.cancelsWeb" : "deleteAccount.keepsRenewing")
    : null;
  return {
    label: t("subscription.manage"),
    open: url ? () => void Linking.openURL(url) : undefined,
    renewal,
    offerBeforeDeleting: management?.renews === true && management.store !== "web" && url !== null,
  };
}
