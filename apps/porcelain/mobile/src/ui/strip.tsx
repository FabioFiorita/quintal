import type { ReactNode } from "react";
import { View } from "react-native";

const looks = {
  raised: "min-h-13 bg-raised py-2",
  sunk: "min-h-11 bg-sunk py-1",
  celadon: "bg-celadon-soft py-2.5",
  amber: "bg-amber-soft py-2.5",
  ink: "bg-sunk py-2.5",
} as const;

export function Strip({
  label,
  look,
  children,
}: {
  label?: string;
  look: keyof typeof looks;
  children: ReactNode;
}) {
  return (
    <View
      accessibilityLabel={label}
      className={`flex-row items-center gap-3 border-b border-border px-4 ${looks[look]}`}
    >
      {children}
    </View>
  );
}
