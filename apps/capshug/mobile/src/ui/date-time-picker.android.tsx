import { DateTimePickerAndroid } from "@react-native-community/datetimepicker";
import type { PickerProps } from "./date-time-picker.types.ts";
import { usePickerValue } from "./hooks/use-picker-value.ts";
import { PickerButton } from "./picker-button.tsx";

export function Picker({ mode, label, value, onChange, error }: PickerProps) {
  const picker = usePickerValue(mode, value);
  return (
    <PickerButton
      label={label}
      text={picker.text}
      empty={value === null}
      error={error !== undefined}
      onPress={() =>
        DateTimePickerAndroid.open({
          mode,
          value: picker.shown,
          is24Hour: picker.uses24hourClock ?? undefined,
          onValueChange: (_, picked) => onChange(picker.read(picked)),
        })
      }
    />
  );
}
