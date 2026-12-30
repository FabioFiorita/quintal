import DateTimePicker from "@react-native-community/datetimepicker";
import { useThemeColors } from "@quintal/ui/mobile";
import { phoneDate } from "./dates.ts";
import type { MonthCalendarProps } from "./date-time-picker.types.ts";
import { usePickerValue } from "./hooks/use-picker-value.ts";

export function MonthCalendar({ label, value, latest, onChange }: MonthCalendarProps) {
  const picker = usePickerValue("date", value);
  const [accent] = useThemeColors(["--color-selected"]);
  return (
    <DateTimePicker
      mode="date"
      display="inline"
      value={picker.shown}
      maximumDate={phoneDate(latest)}
      locale={picker.locale}
      accentColor={accent}
      accessibilityLabel={label}
      onValueChange={(_, picked) => onChange(picker.read(picked))}
    />
  );
}
