import { localDate, phoneDate, wallTimeIn, writeDay } from "../dates.ts";
import type { PickerMode } from "../date-time-picker.types.ts";
import { useLanguage } from "../language.ts";
import { useClock } from "./use-clock.ts";
import { useToday } from "./use-today.ts";

export function usePickerValue(mode: PickerMode, value: string | null) {
  const { t, locale } = useLanguage();
  const today = useToday();
  const clock = useClock();
  const date = mode === "date";
  return {
    locale,
    uses24hourClock: clock.uses24hourClock,
    shown: date ? phoneDate(value ?? today) : phoneDate(today, value ?? "08:00"),
    read: (picked: Date) => (date ? localDate(picked.getTime()) : wallTimeIn(picked.toISOString())),
    text:
      value === null
        ? t(date ? "picker.chooseDate" : "picker.addTime")
        : date
          ? writeDay(value, locale)
          : clock.writeTime(value),
  };
}
