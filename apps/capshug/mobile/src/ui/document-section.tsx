import { View } from "react-native";
import { Text } from "@quintal/ui/mobile";

export function DocumentSection({
  title,
  paragraphs,
}: {
  title: string;
  paragraphs: readonly string[];
}) {
  return (
    <View className="gap-2">
      <Text variant="heading">{title}</Text>
      {paragraphs.map((paragraph) => (
        <Text key={paragraph} selectable>
          {paragraph}
        </Text>
      ))}
    </View>
  );
}
