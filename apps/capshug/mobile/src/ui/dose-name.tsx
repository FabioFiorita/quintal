import { Text } from "@quintal/ui/mobile";
import { View } from "react-native";

export function DoseName({ name, strength }: { name: string; strength?: string | null }) {
  return (
    <View className="flex-row flex-wrap items-baseline gap-x-1">
      <View className="max-w-full">
        <Text variant="label" lines={2}>
          {name}
        </Text>
      </View>
      {strength ? <Text variant="quiet">{strength}</Text> : null}
    </View>
  );
}

export function Facts({ facts }: { facts: readonly string[] }) {
  return facts.map((fact, index) => (
    <Text key={`${index}:${fact}`} variant="quiet">
      {fact}
    </Text>
  ));
}
