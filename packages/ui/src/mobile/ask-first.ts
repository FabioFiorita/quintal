import { Alert, Platform } from "react-native";
import { useScreenLanguage } from "./language.ts";

export interface AnswerOption {
  readonly label: string;
  readonly danger?: boolean;
  readonly onPress: () => void;
}

export function useAskFirst() {
  const { t } = useScreenLanguage();
  return (title: string, detail: string | undefined, ...answers: readonly AnswerOption[]) =>
    Alert.alert(title, detail, [
      { text: t("app.cancel"), style: "cancel" },
      ...answers.map(({ label, danger, onPress }) => ({
        text: label,
        style: danger ? ("destructive" as const) : ("default" as const),
        onPress,
      })),
    ]);
}

export function tellProblem(t: (key: "app.close") => string, problem: string) {
  const buttons = [{ text: t("app.close") }];
  if (Platform.OS === "android") Alert.alert("", problem, buttons);
  else Alert.alert(problem, undefined, buttons);
}
