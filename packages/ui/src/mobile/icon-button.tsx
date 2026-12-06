import { Pressable } from "react-native";
import { Icon, type IconName, type IconTone } from "./icon.tsx";

const kinds = {
  plain: { box: "active:bg-muted", selected: "bg-selected/15 dark:bg-selected/25" },
  primary: { box: "bg-primary active:opacity-80", selected: "" },
} as const;

export function IconButton({
  icon,
  label,
  onPress,
  kind = "plain",
  tone,
  selected = false,
  disabled = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  kind?: keyof typeof kinds;
  tone?: IconTone;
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
      className={`size-10 items-center justify-center rounded-full ${kinds[kind].box} ${selected ? kinds[kind].selected : ""} ${disabled ? "opacity-50" : ""}`}
    >
      <Icon
        name={icon}
        size={22}
        tone={selected ? "brand" : (tone ?? (kind === "primary" ? "onAction" : "text"))}
      />
    </Pressable>
  );
}
