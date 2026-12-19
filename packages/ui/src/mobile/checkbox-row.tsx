import { Pressable, View } from "react-native";
import { Text } from "./text.tsx";
import { TickBox } from "./tick-box.tsx";

export function CheckboxRow({
  label,
  checked,
  error,
  onChange,
}: {
  label: string;
  checked: boolean;
  error?: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <View className="gap-1.5">
      <Pressable
        accessibilityRole="checkbox"
        accessibilityLabel={label}
        accessibilityState={{ checked }}
        onPress={() => onChange(!checked)}
        className="min-h-11 flex-row items-center gap-3 active:opacity-80"
      >
        <TickBox ticked={checked} outline={error === undefined ? "strong" : "problem"} />
        <View className="min-w-0 flex-1">
          <Text>{label}</Text>
        </View>
      </Pressable>
      {error ? (
        <View className="pl-9">
          <Text variant="error">{error}</Text>
        </View>
      ) : null}
    </View>
  );
}
