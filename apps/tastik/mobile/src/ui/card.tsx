import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

export function Card({
  children,
  onPress,
  label,
}: {
  children: ReactNode;
  onPress?: () => void;
  label?: string;
}) {
  const className = "gap-1 rounded-2xl border border-border bg-card px-4 py-3.5";
  if (!onPress) return <View className={className}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`${className} active:bg-muted`}
    >
      {children}
    </Pressable>
  );
}
