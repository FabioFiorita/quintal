import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { Pressable, View } from "react-native";
import { withUniwind } from "uniwind";
import { Icon } from "./icon.tsx";
import { Text } from "./text.tsx";

const Glass = withUniwind(GlassView);

export function SheetCloseButton({ label, onPress }: { label: string; onPress: () => void }) {
  const button = (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={onPress}
      className="size-11 items-center justify-center active:opacity-60"
    >
      <Icon name="close" size={20} tone="text" />
    </Pressable>
  );
  if (!isLiquidGlassAvailable()) {
    return (
      <View className="size-11 items-center justify-center rounded-full border border-border bg-muted/70">
        {button}
      </View>
    );
  }
  return (
    <Glass glassEffectStyle="regular" isInteractive className="size-11 rounded-full">
      {button}
    </Glass>
  );
}

export function SheetTitle({
  title,
  variant = "heading",
  closeLabel,
  onClose,
}: {
  title: string;
  variant?: "heading" | "name";
  closeLabel: string;
  onClose: () => void;
}) {
  return (
    <View className="flex-row items-center gap-2 pb-2">
      <SheetCloseButton label={closeLabel} onPress={onClose} />
      <View className="flex-1">
        <Text variant={variant} center>
          {title}
        </Text>
      </View>
      <View aria-hidden className="size-11" />
    </View>
  );
}
