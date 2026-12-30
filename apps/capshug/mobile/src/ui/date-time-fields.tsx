import { IconButton, Text } from "@quintal/ui/mobile";
import { View } from "react-native";
import { Picker } from "./date-time-picker";
import type { FieldProps, PickerProps } from "./date-time-picker.types.ts";
import { useLanguage } from "./language.ts";

function PickerField({
  hideLabel,
  onClear,
  ...picker
}: PickerProps & { hideLabel?: boolean; onClear?: () => void }) {
  const { t } = useLanguage();
  return (
    <View className="gap-1.5">
      {hideLabel ? null : <Text variant="label">{picker.label}</Text>}
      <View className="flex-row items-center gap-2">
        <Picker {...picker} />
        {onClear === undefined ? null : picker.value === null ? (
          <View className="w-10" />
        ) : (
          <IconButton icon="close" label={t("picker.clearDate")} onPress={onClear} />
        )}
      </View>
      {picker.error ? <Text variant="error">{picker.error}</Text> : null}
    </View>
  );
}

export function DateField(props: FieldProps) {
  return <PickerField mode="date" {...props} />;
}

export function OptionalDateField(
  props: Omit<FieldProps, "value"> & { value: string | null; onClear: () => void },
) {
  return <PickerField mode="date" {...props} />;
}

export function TimeField(props: Omit<FieldProps, "value"> & { value: string | null }) {
  return <PickerField mode="time" {...props} />;
}
