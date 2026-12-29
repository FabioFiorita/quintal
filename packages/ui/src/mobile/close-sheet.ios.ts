import type { NativeStackNavigationOptions } from "expo-router";
import { useGoBack } from "./first-screen-under.tsx";
import { useScreenLanguage } from "./language.ts";

export function useCloseSheet(): NativeStackNavigationOptions {
  const { t } = useScreenLanguage();
  const close = useGoBack();
  return {
    unstable_headerLeftItems: () => [
      {
        type: "button",
        label: "",
        icon: { type: "sfSymbol", name: "xmark" },
        accessibilityLabel: t("app.close"),
        onPress: close,
      },
    ],
  };
}

export const noCloseSheet: NativeStackNavigationOptions = { unstable_headerLeftItems: undefined };
