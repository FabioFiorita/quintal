import type { ReactNode } from "react";
import { ActivityIndicator, Pressable, Text as NativeText, View } from "react-native";
import { pressState } from "./button.tsx";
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
  checked,
  selected,
  disabled = false,
  loading,
  spinner = "accent-muted-foreground",
}: {
  children: ReactNode;
  onPress?: () => void;
  onLongPress?: () => void;
  label?: string;
  value?: string;
  checked?: boolean;
  selected?: boolean;
  disabled?: boolean;
  loading?: boolean;
  spinner?: string;
}) {
  const ground = selected ? "bg-selected/15 dark:bg-selected/25" : "";
  if (!onPress && !onLongPress) return <View className={`${rowClass} ${ground}`}>{children}</View>;
  const press = pressState({ loading: loading === true, disabled });
  return (
    <Pressable
      accessibilityRole={checked === undefined ? "button" : "checkbox"}
      accessibilityLabel={label}
      accessibilityValue={value === undefined ? undefined : { text: value }}
      accessibilityState={{ ...press.accessibilityState, checked, selected }}
      disabled={press.disabled}
      onPress={onPress}
      onLongPress={onLongPress}
      className={`${rowClass} ${ground || "active:bg-muted"} ${press.dimmed}`}
    >
      {children}
      {loading === undefined ? null : (
        <View className="w-5 items-center">
          {loading ? <ActivityIndicator colorClassName={spinner} /> : null}
        </View>
      )}
    </Pressable>
  );
}

function RowText({ label, detail }: { label: string; detail?: string | null }) {
  return (
    <View className="flex-1 gap-0.5 py-2">
      <Text>{label}</Text>
      {detail ? <Text variant="quiet">{detail}</Text> : null}
    </View>
  );
}

function RowValue({ value }: { value: string }) {
  return (
    <NativeText
      numberOfLines={1}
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
}: {
  label: string;
  value?: string;
  detail?: string | null;
}) {
  return (
    <Row>
      <RowText label={label} detail={detail} />
      {value ? <RowValue value={value} /> : null}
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
  disabled = false,
  loading = false,
  onPress,
}: {
  label: string;
  disabled?: boolean;
  loading?: boolean;
  onPress: () => void;
}) {
  return (
    <Row
      label={label}
      onPress={onPress}
      disabled={disabled}
      loading={loading}
      spinner="accent-selected"
    >
      <NativeText className="flex-1 py-2 font-sans text-[17px] text-selected">{label}</NativeText>
    </Row>
  );
}
