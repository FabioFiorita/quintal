import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "@quintal/ui/mobile";

export function EmptyState({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children?: ReactNode;
}) {
  return (
    <View className="items-center gap-2 rounded-2xl border border-border bg-card px-6 py-10">
      <Text variant="heading" center>
        {title}
      </Text>
      {hint ? (
        <Text variant="quiet" center>
          {hint}
        </Text>
      ) : null}
      {children}
    </View>
  );
}
