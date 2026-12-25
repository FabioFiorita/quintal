import type { ChapterFact, PartOfDay } from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";
import { weekdayName } from "@capshug/i18n/dates";

const partLabels = {
  morning: "rhythm.morning",
  afternoon: "rhythm.afternoon",
  evening: "rhythm.evening",
  night: "rhythm.night",
} as const satisfies Record<PartOfDay, string>;

export function dosesCount(locale: Locale, count: number) {
  return new Intl.NumberFormat(locale).format(count);
}

export function factLine(t: Translate, locale: Locale, fact: ChapterFact) {
  switch (fact.kind) {
    case "longestStreak":
      return t("rhythm.factLongestStreak", { days: fact.streakDays });
    case "bestTimeOfDay":
      return t("rhythm.factBestTimeOfDay", {
        part: t(partLabels[fact.partOfDay]),
        percent: fact.onTimePercent,
      });
    case "hardestWeekday":
      return t("rhythm.factHardestWeekday", {
        weekday: weekdayName(locale, fact.weekday, "long"),
        percent: fact.onTimePercent,
      });
    case "mostMissed":
      return t("rhythm.factMostMissed", { name: fact.name, missed: fact.missed });
    case "steadiestMedicine":
      return t("rhythm.factSteadiestMedicine", { name: fact.name, percent: fact.onTimePercent });
    case "onTimeShare":
      return t("rhythm.factOnTimeShare", {
        percent: fact.onTimePercent,
        doses: dosesCount(locale, fact.doses),
      });
  }
}
