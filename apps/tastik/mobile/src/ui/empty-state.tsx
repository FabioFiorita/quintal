import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./text.tsx";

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
    <View className="items-center gap-2 rounded-card border border-hairline bg-card px-6 py-10">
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
