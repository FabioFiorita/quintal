import { Pressable, View } from "react-native";
import { Icon } from "@quintal/ui/mobile";

export function Checkbox({
  checked,
  label,
  onChange,
}: {
  checked: boolean;
  label: string;
  onChange: (checked: boolean) => void;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={label}
      accessibilityState={{ checked }}
      hitSlop={8}
      onPress={() => onChange(!checked)}
      className="size-11 items-center justify-center"
    >
      <View
        className={`size-7 items-center justify-center rounded-full border-2 ${checked ? "border-primary bg-primary" : "border-input bg-input/30"}`}
      >
        {checked ? <Icon name="check" size={16} tone="onTick" bold /> : null}
      </View>
    </Pressable>
  );
}
