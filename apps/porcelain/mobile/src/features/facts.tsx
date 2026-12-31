import { View } from "react-native";
import { Text } from "../ui/index.ts";

export function Facts({ facts }: { facts: readonly string[] }) {
  if (facts.length === 0) return null;
  return (
    <View className="flex-row flex-wrap gap-x-3">
      {facts.map((fact) => (
        <Text key={fact} variant="quiet">
          {fact}
        </Text>
      ))}
    </View>
  );
}
