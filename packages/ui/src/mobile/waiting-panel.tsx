import type { ReactNode } from "react";
import { ActivityIndicator, View } from "react-native";
import { useBeats, WaitingBar } from "./motion.tsx";
import { Text } from "./text.tsx";

export function WaitingPanel({
  title,
  steps,
  expected,
  done = false,
  children,
}: {
  title: string;
  steps: readonly string[];
  expected: number;
  done?: boolean;
  children: ReactNode;
}) {
  const step = useBeats(steps.length - 1, expected / 2);
  return (
    <View className="gap-7 pt-4">
      {children}
      <View className="gap-4" accessibilityLiveRegion="polite">
        <Text variant="heading" center>
          {title}
        </Text>
        <WaitingBar label={title} expected={expected} done={done} />
        <View className="flex-row items-center justify-center gap-2.5">
          <ActivityIndicator size="small" colorClassName="accent-selected" />
          <Text variant="quiet">{steps[step] ?? title}</Text>
        </View>
      </View>
    </View>
  );
}
