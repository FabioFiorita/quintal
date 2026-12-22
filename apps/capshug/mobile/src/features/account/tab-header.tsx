import { Stack, useRouter } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import { IconButton, useLanguage, useWideScreen } from "../../ui/index.ts";

export function AccountButton() {
  const { t } = useLanguage();
  const router = useRouter();
  return (
    <IconButton
      icon="account"
      label={t("settings.title")}
      onPress={() => router.navigate("/account")}
    />
  );
}

export function TabHeader({ actions }: { actions?: ReactNode }) {
  const wide = useWideScreen();
  const beside = (
    <View className="flex-row items-center gap-1">
      <AccountButton />
      {actions}
    </View>
  );
  return (
    <Stack.Screen
      options={{
        headerLeft: wide ? undefined : () => <AccountButton />,
        headerRight: wide ? () => beside : actions === undefined ? undefined : () => actions,
      }}
    />
  );
}
