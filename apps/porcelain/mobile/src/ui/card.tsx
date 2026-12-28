import type { ReactNode } from "react";
import { Pressable, View } from "react-native";

const looks = {
  raised: "rounded-2xl border border-border bg-paper active:bg-raised",
  bare: "active:opacity-70",
  plain: "rounded-xl border border-transparent active:bg-pick",
  chosen: "rounded-xl border border-border bg-raised",
} as const;

export function Card({
  look = "raised",
  row = false,
  label,
  open,
  selected,
  onPress,
  children,
}: {
  look?: keyof typeof looks;
  row?: boolean;
  label?: string;
  open?: boolean;
  selected?: boolean;
  onPress?: () => void;
  children: ReactNode;
}) {
  const near = `px-3 py-3 ${row ? "gap-3" : "gap-1"}`;
  const room = { raised: "gap-3 px-4 py-4", bare: "", plain: near, chosen: near }[look];
  const box = `${looks[look]} ${room} ${row ? "flex-row items-center" : ""}`;
  if (!onPress) return <View className={box}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: open, selected }}
      onPress={onPress}
      className={box}
    >
      {children}
    </Pressable>
  );
}
