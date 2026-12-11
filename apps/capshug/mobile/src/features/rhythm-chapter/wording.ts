import type { ChapterFact, PartOfDay } from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";

const partLabels = {
  morning: "rhythm.morning",
  afternoon: "rhythm.afternoon",
  evening: "rhythm.evening",
  night: "rhythm.night",
} as const satisfies Record<PartOfDay, string>;

export function dosesCount(locale: Locale, count: number) {
  return new Intl.NumberFormat(locale).format(count);
}

function weekdayName(locale: Locale, weekday: number) {
  const sunday = Date.UTC(2026, 10, 29);
  return new Intl.DateTimeFormat(locale, { weekday: "long", timeZone: "UTC" }).format(
    new Date(sunday + weekday * 86_400_000),
  );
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
        weekday: weekdayName(locale, fact.weekday),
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
