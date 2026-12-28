import { useThemeColors } from "@quintal/ui/mobile";
import { Pressable, TextInput, View } from "react-native";
import { Glyph } from "./glyph.tsx";

export function SearchField({
  label,
  clear,
  value,
  onChange,
  onSubmit,
}: {
  label: string;
  clear: string;
  value: string;
  onChange: (value: string) => void;
  onSubmit: () => void;
}) {
  const [quiet] = useThemeColors(["--color-muted-foreground"]);
  return (
    <View className="min-h-12 flex-1 flex-row items-center rounded-xl border border-input bg-raised pl-3.5">
      <Glyph name="search" size={18} tone="quiet" />
      <TextInput
        accessibilityLabel={label}
        placeholder={label}
        placeholderTextColor={quiet}
        value={value}
        onChangeText={onChange}
        onSubmitEditing={onSubmit}
        returnKeyType="search"
        autoCapitalize="none"
        autoCorrect={false}
        className="min-h-12 flex-1 px-2.5 font-sans text-[16px] text-foreground"
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={clear}
          onPress={() => onChange("")}
          className="size-11 items-center justify-center active:opacity-60"
        >
          <Glyph name="clear" size={18} tone="quiet" />
        </Pressable>
      ) : null}
    </View>
  );
}
