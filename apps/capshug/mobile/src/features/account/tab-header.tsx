import { AccountButton } from "@quintal/auth/mobile";
import { Stack } from "expo-router";
import type { ReactNode } from "react";
import { View } from "react-native";
import { useWideScreen } from "../../ui/index.ts";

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
