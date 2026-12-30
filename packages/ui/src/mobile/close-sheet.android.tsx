import type { NativeStackNavigationOptions } from "expo-router";
import { useGoBack } from "./first-screen-under.tsx";
import { IconButton } from "./icon-button.tsx";
import { useScreenLanguage } from "./language.ts";

export function useCloseSheet(): NativeStackNavigationOptions {
  const { t } = useScreenLanguage();
  const close = useGoBack();
  return {
    headerLeft: () => <IconButton icon="close" label={t("app.close")} onPress={close} />,
  };
}

export const noCloseSheet: NativeStackNavigationOptions = { headerLeft: undefined };
