import { Alert, type AlertButton } from "react-native";

export function showAlert(title: string, detail?: string, buttons?: AlertButton[]) {
  Alert.alert("", [title, detail].filter(Boolean).join("\n\n"), buttons);
}
