import { View } from "react-native";
import { Text } from "./text.tsx";

export function ScreenMessage({ title, body }: { title: string; body: string }) {
  return (
    <View className="gap-2">
      <Text variant="title">{title}</Text>
      <Text>{body}</Text>
    </View>
  );
}
