import type { ReactNode } from "react";
import { View } from "react-native";

const grounds = {
  ink: "bg-background",
  celadon: "bg-celadon-soft",
  amber: "bg-amber-soft",
} as const;

export function Strip({
  label,
  tone = "ink",
  children,
}: {
  label?: string;
  tone?: keyof typeof grounds;
  children: ReactNode;
}) {
  return (
    <View
      accessibilityLabel={label}
      className={`min-h-11 flex-row items-center gap-3 border-b border-border px-4 py-2 ${grounds[tone]}`}
    >
      {children}
    </View>
  );
}
