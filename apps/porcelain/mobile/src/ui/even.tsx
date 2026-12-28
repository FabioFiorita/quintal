import { Children, type ReactNode } from "react";
import { View } from "react-native";

export function Even({ children }: { children: ReactNode }) {
  return (
    <View className="flex-row flex-wrap gap-2">
      {Children.map(children, (child) => (child ? <View className="grow">{child}</View> : null))}
    </View>
  );
}
