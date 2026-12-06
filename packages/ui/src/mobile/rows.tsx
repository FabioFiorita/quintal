import type { ReactNode } from "react";
import { Pressable, Text as NativeText, View } from "react-native";
import { Icon } from "./icon.tsx";
import { Text } from "./text.tsx";

export function Rows({ title, children }: { title?: string; children: ReactNode }) {
  const group = (
    <View className="overflow-hidden rounded-2xl border border-border bg-card">
      <View className="-mb-px">{children}</View>
    </View>
  );
  if (title === undefined) return group;
  return (
    <View className="gap-2">
      <View className="px-3">
        <Text variant="section">{title}</Text>
      </View>
      {group}
    </View>
  );
}

const rowClass = "min-h-14 flex-row items-center gap-2 border-b border-border px-3 py-1.5";

export function Row({
  children,
  onPress,
  onLongPress,
  label,
  value,
  disabled = false,
}: {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  label?: string;
  value?: string;
  disabled?: boolean;
}) {
  if (!onPress && !onLongPress) return <View className={rowClass}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityValue={value === undefined ? undefined : { text: value }}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      className={`${rowClass} active:bg-muted ${disabled ? "opacity-50" : ""}`}
    >
      {children}
    </Pressable>
  );
}

function RowText({
  label,
  detail,
  selectable = false,
}: {
  label: string;
  detail?: string | null;
  selectable?: boolean;
}) {
  return (
    <View className="flex-1 gap-0.5 py-2">
      <Text selectable={selectable}>{label}</Text>
      {detail ? <Text variant="quiet">{detail}</Text> : null}
    </View>
  );
}

function RowValue({ value, selectable = false }: { value: string; selectable?: boolean }) {
  return (
    <NativeText
      numberOfLines={1}
      selectable={selectable}
      className="max-w-[60%] shrink font-sans text-[17px] text-muted-foreground"
    >
      {value}
    </NativeText>
  );
}

export function InfoRow({
  label,
  value,
  detail,
  selectable = false,
}: {
  label: string;
  value?: string;
  detail?: string | null;
  selectable?: boolean;
}) {
  return (
    <Row>
      <RowText label={label} detail={detail} />
      {value ? <RowValue value={value} selectable={selectable} /> : null}
    </Row>
  );
}

export function LinkRow({
  label,
  value,
  detail,
  accessibilityLabel,
  onPress,
}: {
  label: string;
  value?: string;
  detail?: string | null;
  accessibilityLabel?: string;
  onPress: () => void;
}) {
  return (
    <Row label={accessibilityLabel ?? label} value={value} onPress={onPress}>
      <RowText label={label} detail={detail} />
      {value ? <RowValue value={value} /> : null}
      <Icon name="next" size={18} tone="quiet" />
    </Row>
  );
}

export function ActionRow({
  label,
  destructive = false,
  disabled = false,
  onPress,
}: {
  label: string;
  destructive?: boolean;
  disabled?: boolean;
  onPress: () => void;
}) {
  return (
    <Row label={label} onPress={onPress} disabled={disabled}>
      <NativeText
        className={`flex-1 py-2 font-sans text-[17px] ${destructive ? "text-destructive" : "text-foreground"}`}
      >
        {label}
      </NativeText>
    </Row>
  );
}
