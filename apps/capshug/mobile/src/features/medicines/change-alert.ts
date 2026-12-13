import type { Translate } from "@capshug/i18n";
import { Alert } from "react-native";
import { requiresSubscription } from "../paywall/refusal.ts";

export function changeAlert(t: Translate, message: (t: Translate, error: unknown) => string) {
  return (error: unknown) => {
    if (requiresSubscription(error)) return;
    Alert.alert(message(t, error), undefined, [{ text: t("medicines.close") }]);
  };
}
