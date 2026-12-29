import { DateField } from "./date-time-fields.tsx";
import type { MonthCalendarProps } from "./date-time-picker.types.ts";

export function MonthCalendar({ label, value, onChange }: MonthCalendarProps) {
  return <DateField label={label} value={value} onChange={onChange} />;
}
