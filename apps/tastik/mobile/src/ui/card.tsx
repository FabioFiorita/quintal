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
  const className = "gap-1 rounded-card border border-hairline bg-card px-4 py-3.5";
  if (!onPress) return <View className={className}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      className={`${className} active:bg-control-pressed`}
    >
      {children}
    </Pressable>
  );
}

export function Rows({ children }: { children: ReactNode }) {
  return (
    <View className="overflow-hidden rounded-card border border-hairline bg-card">{children}</View>
  );
}

export function Row({
  children,
  last = false,
  onPress,
  label,
}: {
  children: ReactNode;
  last?: boolean;
  onPress?: () => void;
  label?: string;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      onPress={onPress}
      className={`min-h-14 flex-row items-center gap-2 px-3 py-1.5 active:bg-control-pressed ${last ? "" : "border-b border-hairline"}`}
    >
      {children}
    </Pressable>
  );
}
