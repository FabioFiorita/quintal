import type { Translate } from "@capshug/i18n";
import { Alert, Platform } from "react-native";
import { requiresSubscription } from "@quintal/subscriptions/client";

export function changeAlert(t: Translate, message: (t: Translate, error: unknown) => string) {
  return (error: unknown) => {
    if (requiresSubscription(error)) return;
    const detail = message(t, error);
    const buttons = [{ text: t("medicines.close") }];
    if (Platform.OS === "android") Alert.alert("", detail, buttons);
    else Alert.alert(detail, undefined, buttons);
  };
}
