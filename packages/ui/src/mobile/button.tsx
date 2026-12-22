import { use } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";
import { Icon, type IconName } from "./icon.tsx";
import { inlineMainActionMessage, PinnedActionContext } from "./pinned-context.ts";

const kinds = {
  primary: {
    box: "bg-primary active:opacity-80",
    label: "text-primary-foreground",
    spinner: "accent-primary-foreground",
  },
  secondary: {
    box: "border border-border bg-input/30 active:bg-muted",
    label: "text-foreground",
    spinner: "accent-foreground",
  },
  quiet: {
    box: "active:bg-muted",
    label: "text-foreground",
    spinner: "accent-foreground",
  },
  danger: {
    box: "border border-transparent bg-destructive/10 active:bg-destructive/20 dark:bg-destructive/20 dark:active:bg-destructive/30",
    label: "text-destructive",
    spinner: "accent-destructive",
  },
} as const;

const sizes = {
  regular: { box: "min-h-12 rounded-4xl py-2.5", label: "text-[17px]", hitSlop: 0 },
  compact: { box: "min-h-9 rounded-4xl px-4", label: "text-[15px]", hitSlop: 6 },
} as const;

export function pressState({ loading, disabled }: { loading: boolean; disabled: boolean }) {
  const locked = loading || disabled;
  return {
    disabled: locked,
    accessibilityState: { disabled: locked, busy: loading },
    dimmed: disabled && !loading ? "opacity-50" : "",
    content: loading ? "opacity-0" : "",
  };
}

export function ButtonSpinner({ colorClassName }: { colorClassName: string }) {
  return (
    <View className="absolute inset-0 items-center justify-center" pointerEvents="none">
      <ActivityIndicator colorClassName={colorClassName} />
    </View>
  );
}

export function Button({
  label,
  accessibilityLabel,
  onPress,
  kind = "primary",
  size = "regular",
  disabled = false,
  loading = false,
  largestScale,
  icon,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  kind?: keyof typeof kinds;
  size?: keyof typeof sizes;
  disabled?: boolean;
  loading?: boolean;
  largestScale?: number;
  icon?: IconName;
}) {
  const insideActionScreen = use(PinnedActionContext) !== null;
  if (kind === "primary" && insideActionScreen && (typeof __DEV__ === "undefined" || __DEV__)) {
    throw new Error(inlineMainActionMessage);
  }
  const padding = size === "compact" ? "" : kind === "quiet" ? "px-2 shrink" : "px-5";
  const press = pressState({ loading, disabled });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={press.accessibilityState}
      disabled={press.disabled}
      hitSlop={sizes[size].hitSlop}
      onPress={onPress}
      className={`flex-row items-center justify-center gap-2 ${padding} ${sizes[size].box} ${kinds[kind].box} ${press.dimmed}`}
    >
      {icon ? (
        <View className={press.content}>
          <Icon name={icon} size={20} tone={kind === "primary" ? "onAction" : "text"} />
        </View>
      ) : null}
      <Text
        maxFontSizeMultiplier={largestScale}
        className={`shrink text-center font-sans font-semibold ${sizes[size].label} ${kinds[kind].label} ${press.content}`}
      >
        {label}
      </Text>
      {loading ? <ButtonSpinner colorClassName={kinds[kind].spinner} /> : null}
    </Pressable>
  );
}
