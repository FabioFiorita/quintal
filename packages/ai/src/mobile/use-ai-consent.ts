import type { TranslateWords } from "@quintal/i18n";
import { useAppLanguage } from "@quintal/i18n/language";
import { Alert } from "react-native";
import { askBeforeAi, type AiChoiceOnDevice, type AiPermission } from "../client/choice.ts";
import type { AiWords } from "../locales/index.ts";

type ConsentWords = AiWords & { readonly "aiConsent.detailOnPhone": string };

function askOnPhone(
  t: TranslateWords<ConsentWords>,
  openPrivacyPolicy: () => void,
): Promise<boolean> {
  return new Promise((answer) => {
    Alert.alert(t("aiConsent.title"), t("aiConsent.detailOnPhone"), [
      {
        text: t("aiConsent.privacy"),
        onPress: () => {
          answer(false);
          openPrivacyPolicy();
        },
      },
      { text: t("aiConsent.notNow"), style: "cancel", onPress: () => answer(false) },
      { text: t("aiConsent.allow"), onPress: () => answer(true) },
    ]);
  });
}

export function useConsentOnPhone(choice: AiChoiceOnDevice, openPrivacyPolicy: () => void) {
  const { t } = useAppLanguage<ConsentWords>();
  return async function afterConsent(proceed: (permission: AiPermission) => void) {
    const permission = await askBeforeAi(choice, () => askOnPhone(t, openPrivacyPolicy));
    if (permission) proceed(permission);
    return permission !== undefined;
  };
}
