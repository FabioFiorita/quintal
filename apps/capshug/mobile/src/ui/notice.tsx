import { Text, useWideScreen } from "@quintal/ui/mobile";
import type { ReactNode } from "react";
import { View } from "react-native";

export function Notice({
  title,
  actions,
  children,
}: {
  title: string;
  actions: ReactNode;
  children: ReactNode;
}) {
  const wide = useWideScreen();
  return (
    <View
      className={`${wide ? "flex-row items-center" : ""} gap-3 rounded-2xl border border-border bg-card px-4 py-3`}
    >
      <View className={`${wide ? "min-w-0 flex-1" : ""} gap-1`}>
        <Text variant="label">{title}</Text>
        {children}
      </View>
      {actions}
    </View>
  );
}
