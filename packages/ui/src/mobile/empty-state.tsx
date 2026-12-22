import type { ReactNode } from "react";
import { View } from "react-native";
import { Text } from "./text.tsx";

export function EmptyState({
  title,
  hint,
  picture,
  children,
}: {
  title: string;
  hint?: string;
  picture?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <View className="items-center gap-2 rounded-2xl border border-border bg-card px-6 py-10">
      {picture ? <View className="mb-2">{picture}</View> : null}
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
