import { Pressable } from "react-native";
import { Icon, type IconName } from "./icon.tsx";

export function IconButton({
  icon,
  label,
  onPress,
  selected = false,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  selected?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, disabled }}
      hitSlop={10}
      onPress={onPress}
      disabled={disabled}
      className={`size-10 items-center justify-center rounded-full active:bg-muted ${selected ? "bg-muted" : ""} ${disabled ? "opacity-50" : ""}`}
    >
      <Icon name={icon} size={22} />
    </Pressable>
  );
}
