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

export function Rows({ children }: { children: ReactNode }) {
  return (
    <View className="overflow-hidden rounded-2xl border border-border bg-card">{children}</View>
  );
}

export function Row({
  children,
  last = false,
  onPress,
  onLongPress,
  label,
}: {
  children: ReactNode;
  last?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  label?: string;
}) {
  return (
    <Pressable
      accessibilityLabel={label}
      onPress={onPress}
      onLongPress={onLongPress}
      className={`min-h-14 flex-row items-center gap-2 px-3 py-1.5 active:bg-muted ${last ? "" : "border-b border-border"}`}
    >
      {children}
    </Pressable>
  );
}
