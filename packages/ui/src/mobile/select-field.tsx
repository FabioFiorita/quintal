import { Pressable, Text as NativeText, View } from "react-native";
import { Icon } from "./icon.tsx";
import { Menu } from "./menu";
import type { MenuSection } from "./menu.types.ts";
import { Text } from "./text.tsx";

export function SelectField({
  label,
  shown,
  sections,
  hideLabel = false,
}: {
  label: string;
  shown: string;
  sections: readonly MenuSection[];
  hideLabel?: boolean;
}) {
  return (
    <View className="gap-1.5">
      {hideLabel ? null : <Text variant="label">{label}</Text>}
      <Menu fill label={`${label}, ${shown}`} title={label} sections={sections}>
        {(open) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${label}, ${shown}`}
            onPress={open}
            className="min-h-12 flex-row items-center gap-3 rounded-4xl border border-input bg-input/30 px-4 active:bg-muted"
          >
            <NativeText className="flex-1 py-2 font-sans text-[17px] text-foreground">
              {shown}
            </NativeText>
            <Icon name="choose" size={18} tone="quiet" />
          </Pressable>
        )}
      </Menu>
    </View>
  );
}
