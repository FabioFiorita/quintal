import type { ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import { useThemeColors } from "./theme-colors.ts";

export function Loading({ label }: { label: string }) {
  const [color] = useThemeColors(["--color-muted-foreground"]);
  return (
    <View
      accessibilityLabel={label}
      className="flex-1 items-center justify-center bg-background py-16"
    >
      <ActivityIndicator color={color} />
    </View>
  );
}

export function LoadingWhile({
  waiting,
  label,
  children,
}: {
  waiting: boolean;
  label: string;
  children: ReactNode;
}) {
  return waiting ? <Loading label={label} /> : children;
}
