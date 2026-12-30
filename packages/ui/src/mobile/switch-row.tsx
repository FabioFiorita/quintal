import { Switch, View } from "react-native";
import { paintsThumb } from "./switch-thumb";
import { Text } from "./text.tsx";
import { useThemeColors } from "./theme-colors.ts";

export function SwitchRow({
  label,
  value,
  disabled = false,
  onChange,
}: {
  label: string;
  value: boolean;
  disabled?: boolean;
  onChange: (value: boolean) => void;
}) {
  const [primary, input, thumbOn, thumbOff] = useThemeColors([
    "--color-primary",
    "--color-input",
    "--color-primary-foreground",
    "--color-muted-foreground",
  ]);
  return (
    <View className="min-h-12 flex-row items-center justify-between gap-3">
      <View className="flex-1">
        <Text>{label}</Text>
      </View>
      <View>
        <Switch
          accessibilityLabel={label}
          value={value}
          disabled={disabled}
          onValueChange={onChange}
          trackColor={{ true: primary, false: input }}
          ios_backgroundColor={input}
          thumbColor={paintsThumb ? (value ? thumbOn : thumbOff) : undefined}
        />
      </View>
    </View>
  );
}
