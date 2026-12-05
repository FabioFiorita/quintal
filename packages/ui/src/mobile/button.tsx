import { Pressable, Text } from "react-native";

const kinds = {
  primary: { box: "bg-primary active:opacity-80", label: "text-primary-foreground" },
  secondary: {
    box: "border border-border bg-input/30 active:bg-muted",
    label: "text-foreground",
  },
  danger: {
    box: "border border-transparent bg-destructive/10 active:bg-destructive/20 dark:bg-destructive/20 dark:active:bg-destructive/30",
    label: "text-destructive",
  },
} as const;

const sizes = {
  regular: { box: "min-h-12 rounded-4xl px-5", label: "text-[17px]", hitSlop: 0 },
  compact: { box: "min-h-9 rounded-full px-4", label: "text-[15px]", hitSlop: 6 },
} as const;

export function Button({
  label,
  accessibilityLabel,
  onPress,
  kind = "primary",
  size = "regular",
  disabled = false,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  kind?: keyof typeof kinds;
  size?: keyof typeof sizes;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      hitSlop={sizes[size].hitSlop}
      onPress={onPress}
      className={`items-center justify-center ${sizes[size].box} ${kinds[kind].box} ${disabled ? "opacity-50" : ""}`}
    >
      <Text className={`font-sans font-semibold ${sizes[size].label} ${kinds[kind].label}`}>
        {label}
      </Text>
    </Pressable>
  );
}
