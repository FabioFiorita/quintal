import { Stack, useRouter } from "expo-router";
import type { ReactNode } from "react";
import { IconButton, useLanguage } from "../../ui/index.ts";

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
  return (
    <Stack.Screen
      options={{
        headerLeft: () => <AccountButton />,
        headerRight: actions === undefined ? undefined : () => actions,
      }}
    />
  );
}
