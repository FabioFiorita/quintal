import { Pressable, View } from "react-native";
import { ButtonSpinner, pressState } from "./button.tsx";
import { Icon, type IconName, type IconTone } from "./icon.tsx";

const kinds = {
  plain: {
    box: "active:bg-muted",
    selected: "bg-selected/15 dark:bg-selected/25",
    spinner: "accent-foreground",
  },
  primary: {
    box: "bg-primary active:opacity-80",
    selected: "",
    spinner: "accent-primary-foreground",
  },
} as const;

export function IconButton({
  icon,
  label,
  onPress,
  kind = "plain",
  size = "default",
  tone,
  selected = false,
  disabled = false,
  loading = false,
}: {
  icon: IconName;
  label: string;
  onPress: () => void;
  kind?: keyof typeof kinds;
  size?: "default" | "field";
  tone?: IconTone;
  selected?: boolean;
  disabled?: boolean;
  loading?: boolean;
}) {
  const press = pressState({ loading, disabled });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, ...press.accessibilityState }}
      hitSlop={10}
      onPress={onPress}
      disabled={press.disabled}
      className={`${size === "field" ? "size-12" : "size-10"} items-center justify-center rounded-4xl ${kinds[kind].box} ${selected ? kinds[kind].selected : ""} ${press.dimmed}`}
    >
      <View className={press.content}>
        <Icon
          name={icon}
          size={22}
          tone={selected ? "brand" : (tone ?? (kind === "primary" ? "onAction" : "text"))}
        />
      </View>
      {loading ? <ButtonSpinner colorClassName={kinds[kind].spinner} /> : null}
    </Pressable>
  );
}
