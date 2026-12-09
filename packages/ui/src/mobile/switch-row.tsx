import { Platform, Switch, View } from "react-native";
import { useCSSVariable } from "uniwind";
import { Text } from "./text.tsx";

const color = (value: unknown) => (typeof value === "string" ? value : undefined);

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
  const [primary, primaryForeground, input, mutedForeground] = useCSSVariable([
    "--color-primary",
    "--color-primary-foreground",
    "--color-input",
    "--color-muted-foreground",
  ]).map(color);
  const androidThumb = value ? primaryForeground : mutedForeground;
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
          thumbColor={Platform.OS === "android" ? androidThumb : undefined}
        />
      </View>
    </View>
  );
}
