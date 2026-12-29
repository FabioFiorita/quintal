import { View } from "react-native";
import { Choice } from "./choice.tsx";
import type { PickProps } from "./choice.types.ts";
import { Text } from "./text.tsx";

export function PickOne<Value extends string>(pick: PickProps<Value>) {
  return (
    <View className="gap-1.5">
      <Text variant="label">{pick.label}</Text>
      <Choice {...pick} />
    </View>
  );
}
