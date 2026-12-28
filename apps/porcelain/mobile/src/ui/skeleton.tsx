import { View } from "react-native";

export function Skeleton({ label }: { label: string }) {
  return (
    <View accessibilityLabel={label} accessibilityState={{ busy: true }} className="gap-3 p-5">
      <View className="h-5 w-2/3 rounded-md bg-pick" />
      <View className="h-4 w-full rounded-md bg-pick" />
      <View className="h-4 w-5/6 rounded-md bg-pick" />
    </View>
  );
}
