import { ActivityIndicator, View } from "react-native";
import { useCSSVariable } from "uniwind";

export function Loading({ label }: { label: string }) {
  const color = useCSSVariable("--color-muted-foreground");
  return (
    <View
      accessibilityLabel={label}
      className="flex-1 items-center justify-center bg-background py-16"
    >
      <ActivityIndicator color={typeof color === "string" ? color : undefined} />
    </View>
  );
}
