import { Alert } from "react-native";

export interface AiConsentWording {
  readonly title: string;
  readonly detail: string;
  readonly privacyPolicy: string;
  readonly notNow: string;
  readonly allow: string;
}

export function askOnPhone(wording: AiConsentWording, openPrivacy: () => void): Promise<boolean> {
  return new Promise((answer) => {
    Alert.alert(wording.title, wording.detail, [
      {
        text: wording.privacyPolicy,
        onPress: () => {
          answer(false);
          openPrivacy();
        },
      },
      { text: wording.notNow, style: "cancel", onPress: () => answer(false) },
      { text: wording.allow, onPress: () => answer(true) },
    ]);
  });
}
