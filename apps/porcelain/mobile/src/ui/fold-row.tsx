import { Icon } from "@quintal/ui/mobile";
import type { ReactNode } from "react";
import { Pressable } from "react-native";

export function FoldRow({
  label,
  open,
  onPress,
  children,
}: {
  label: string;
  open: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      className="min-h-14 flex-row items-center gap-2.5 border-b border-border px-3 active:bg-muted"
    >
      {children}
      <Icon name={open ? "down" : "next"} size={18} tone="quiet" />
    </Pressable>
  );
}
