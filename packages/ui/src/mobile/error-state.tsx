import type { ReactNode } from "react";
import { View } from "react-native";
import { Button } from "./button.tsx";
import { Text } from "./text.tsx";

export function ErrorState({
  title,
  detail,
  retryLabel,
  onRetry,
  children,
}: {
  title: string;
  detail?: string;
  retryLabel: string;
  onRetry: () => void;
  children?: ReactNode;
}) {
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-background px-6">
      <Text variant="heading" center>
        {title}
      </Text>
      {detail === undefined ? null : (
        <Text variant="quiet" center selectable lines={6}>
          {detail}
        </Text>
      )}
      <Button label={retryLabel} onPress={onRetry} />
      {children}
    </View>
  );
}
