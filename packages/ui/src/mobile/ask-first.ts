import { Alert } from "react-native";
import { useScreenLanguage } from "./language.ts";
import { showAlert } from "./show-alert";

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
  showAlert(problem, undefined, [{ text: t("app.close") }]);
}
