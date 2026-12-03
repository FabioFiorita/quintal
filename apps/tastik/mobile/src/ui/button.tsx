import { Pressable, Text } from "react-native";

const kinds = {
  primary: { box: "bg-action active:opacity-80", label: "text-on-action" },
  secondary: {
    box: "border border-hairline bg-control active:bg-control-pressed",
    label: "text-text",
  },
  danger: {
    box: "border border-danger bg-control active:bg-control-pressed",
    label: "text-danger",
  },
} as const;

export function Button({
  label,
  onPress,
  kind = "primary",
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  kind?: keyof typeof kinds;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      className={`min-h-12 items-center justify-center rounded-control px-5 ${kinds[kind].box} ${disabled ? "opacity-50" : ""}`}
    >
      <Text className={`font-sans text-[17px] font-semibold ${kinds[kind].label}`}>{label}</Text>
    </Pressable>
  );
}
