import type { ReactNode } from "react";
import { View } from "react-native";
import { Button } from "./button.tsx";
import { useScreenLanguage } from "./language.ts";
import { Text } from "./text.tsx";

type WayOut = { onRetry: () => void } | { action: { label: string; onPress: () => void } };

export function ErrorState({
  title,
  detail,
  children,
  ...wayOut
}: { title: string; detail?: string; children?: ReactNode } & WayOut) {
  const { t } = useScreenLanguage();
  const button =
    "action" in wayOut ? wayOut.action : { label: t("app.retry"), onPress: wayOut.onRetry };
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
      <Button {...button} />
      {children}
    </View>
  );
}
