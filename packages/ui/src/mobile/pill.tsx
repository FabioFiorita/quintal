import { Pressable, Text, View } from "react-native";
import { ButtonSpinner, pressState } from "./button.tsx";
import { Icon, type IconName, type IconTone } from "./icon.tsx";

const box =
  "min-h-9 flex-row items-center rounded-4xl border border-border bg-input/30 px-3.5 py-1.5";

export function Pill({
  label,
  accessibilityLabel,
  icon,
  iconTone = "quiet",
  loading = false,
  onPress,
}: {
  label: string;
  accessibilityLabel?: string;
  icon?: IconName;
  iconTone?: IconTone | undefined;
  loading?: boolean;
  onPress?: () => void;
}) {
  const press = pressState({ loading, disabled: false });
  const content = (
    <View className={`shrink flex-row items-center gap-1.5 ${press.content}`}>
      {icon ? <Icon name={icon} size={16} tone={iconTone} /> : null}
      <Text className="shrink font-sans text-[14px] font-semibold text-foreground">{label}</Text>
    </View>
  );
  if (!onPress) return <View className={box}>{content}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={press.accessibilityState}
      disabled={press.disabled}
      hitSlop={6}
      onPress={onPress}
      className={`${box} active:bg-muted`}
    >
      {content}
      {loading ? <ButtonSpinner colorClassName="accent-foreground" /> : null}
    </Pressable>
  );
}
