import { View } from "react-native";
import { Button, Text } from "@quintal/ui/mobile";

export function ErrorState({
  title,
  retryLabel,
  onRetry,
}: {
  title: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-background px-6">
      <Text variant="heading" center>
        {title}
      </Text>
      <Button label={retryLabel} onPress={onRetry} />
    </View>
  );
}
