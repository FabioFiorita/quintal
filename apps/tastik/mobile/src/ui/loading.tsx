import { ActivityIndicator, View } from "react-native";
import { useCSSVariable } from "uniwind";

export function Loading({ label }: { label: string }) {
  const color = useCSSVariable("--color-text-quiet");
  return (
    <View accessibilityLabel={label} className="flex-1 items-center justify-center bg-ground py-16">
      <ActivityIndicator color={typeof color === "string" ? color : undefined} />
    </View>
  );
}
