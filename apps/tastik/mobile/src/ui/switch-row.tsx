import { Switch, View } from "react-native";
import { useCSSVariable } from "uniwind";
import { Text } from "./text.tsx";

export function SwitchRow({
  label,
  value,
  onChange,
}: {
  label: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  const [tick, hairline] = useCSSVariable(["--color-tick", "--color-hairline"]);
  const color = (value: unknown) => (typeof value === "string" ? value : undefined);
  return (
    <View className="min-h-12 flex-row items-center justify-between gap-3">
      <Text>{label}</Text>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        trackColor={{ true: color(tick), false: color(hairline) }}
      />
    </View>
  );
}
