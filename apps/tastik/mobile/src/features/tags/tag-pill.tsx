import { View } from "react-native";
import { Text } from "../../ui/index.ts";

export function TagPill({ name }: { name: string }) {
  return (
    <View className="my-0.5 self-start rounded-full bg-muted px-2.5">
      <Text variant="quiet" lines={1}>
        {name}
      </Text>
    </View>
  );
}
