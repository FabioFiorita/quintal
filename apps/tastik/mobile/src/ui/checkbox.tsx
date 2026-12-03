import { Pressable, View } from "react-native";
import { Icon } from "./icon.tsx";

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
        className={`size-7 items-center justify-center rounded-full border-2 ${checked ? "border-tick bg-tick" : "border-hairline bg-control"}`}
      >
        {checked ? <Icon name="check" size={16} tone="onTick" bold /> : null}
      </View>
    </Pressable>
  );
}
