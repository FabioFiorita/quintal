import { Switch, View } from "react-native";
import { useCSSVariable } from "uniwind";
import { Text } from "@quintal/ui/mobile";

export function SwitchRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const [primary, input] = useCSSVariable(["--color-primary", "--color-input"]);
  const color = (value: unknown) => (typeof value === "string" ? value : undefined);
  return (
    <View className="min-h-12 flex-row items-center justify-between gap-3">
      <Text>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: color(primary), false: color(input) }}
      />
    </View>
  );
}
