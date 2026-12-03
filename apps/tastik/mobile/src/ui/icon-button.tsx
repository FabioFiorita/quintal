import { Pressable } from "react-native";
import { Icon, type IconName } from "./icon.tsx";

export function IconButton({
  icon,
  label,
  onPress,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={10}
      onPress={onPress}
      className="size-10 items-center justify-center rounded-full active:bg-control-pressed"
    >
      <Icon name={icon} size={22} />
    </Pressable>
  );
}
