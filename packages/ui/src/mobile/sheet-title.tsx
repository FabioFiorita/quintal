import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import { Pressable, View } from "react-native";
import { withUniwind } from "uniwind";
import { Icon } from "./icon.tsx";
import { useScreenLanguage } from "./language.ts";
import { Text } from "./text.tsx";

const Glass = withUniwind(GlassView, { style: { fromClassName: "className" } });

export function SheetTitle({
  title,
  variant = "heading",
  onClose,
}: {
  title: string;
  variant?: "heading" | "name";
  onClose: () => void;
}) {
  return (
    <View className="flex-row items-center gap-2 pb-3">
      <SheetCloseButton onPress={onClose} />
      <View className="flex-1 items-center">
        <Text variant={variant} center>
          {title}
        </Text>
      </View>
      <View aria-hidden className="size-11" />
    </View>
  );
}

function SheetCloseButton({ onPress }: { onPress: () => void }) {
  const { t } = useScreenLanguage();
  const label = t("app.close");
  if (isLiquidGlassAvailable()) {
    return (
      <Glass
        glassEffectStyle="regular"
        isInteractive
        className="size-11 items-center justify-center rounded-4xl"
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={label}
          hitSlop={10}
          onPress={onPress}
          className="size-11 items-center justify-center rounded-4xl"
        >
          <Icon name="close" size={20} tone="text" />
        </Pressable>
      </Glass>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={onPress}
      className="size-11 items-center justify-center rounded-4xl border border-border bg-muted/70 active:bg-muted"
    >
      <Icon name="close" size={20} tone="text" />
    </Pressable>
  );
}
