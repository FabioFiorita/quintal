import { useRef } from "react";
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
  onHold,
  onHoldEnd,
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
  onHold?: () => void;
  onHoldEnd?: () => void;
  kind?: keyof typeof kinds;
  size?: "default" | "field" | "inset";
  tone?: IconTone;
  selected?: boolean;
  disabled?: boolean;
  loading?: boolean;
}) {
  const inset = size === "inset";
  const primary = kind === "primary";
  const press = pressState({ loading, disabled });
  const held = useRef(false);
  function hold() {
    held.current = true;
    onHold?.();
  }
  function letGo() {
    if (!held.current) return;
    held.current = false;
    onHoldEnd?.();
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected, ...press.accessibilityState }}
      hitSlop={inset ? 0 : 10}
      onPress={onPress}
      onLongPress={onHoldEnd ? hold : undefined}
      onPressOut={letGo}
      disabled={press.disabled}
      className={`${size === "default" ? "size-10" : "size-12"} items-center justify-center rounded-4xl ${inset ? "active:opacity-80" : `${kinds[kind].box} ${selected ? kinds[kind].selected : ""}`} ${press.dimmed}`}
    >
      {inset ? (
        <View
          pointerEvents="none"
          className={`absolute inset-2 rounded-4xl ${primary ? "bg-primary" : selected ? kinds[kind].selected : ""}`}
        />
      ) : null}
      <View className={press.content}>
        <Icon
          name={icon}
          size={inset ? 18 : 22}
          tone={selected ? "brand" : (tone ?? (primary ? "onAction" : "text"))}
        />
      </View>
      {loading ? <ButtonSpinner colorClassName={kinds[kind].spinner} /> : null}
    </Pressable>
  );
}
