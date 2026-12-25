import { useIsOffline, useRhythm } from "@capshug/client";
import type { DayCompleteness, Rhythm, RhythmDay } from "@capshug/contracts";
import { calendarDay } from "@capshug/i18n/dates";
import type { Translate } from "@capshug/i18n";
import type { ReactNode } from "react";
import { View } from "react-native";
import {
  EmptyState,
  ErrorState,
  Loading,
  Text,
  TwoColumns,
  useLanguage,
  useWideScreen,
} from "../../ui/index.ts";
import { Section } from "../today/dose-line.tsx";
import type { ShownPerson } from "../people/people.ts";
import { Habits } from "./habits.tsx";

const daysInWeek = 7;

const shades = [
  { key: "all", fill: "bg-selected", label: "rhythm.all" },
  { key: "some", fill: "bg-selected/40", label: "rhythm.some" },
  { key: "none", fill: "bg-destructive", label: "rhythm.none" },
  { key: "nothingDue", fill: "border border-border", label: "rhythm.nothingDue" },
] as const satisfies readonly { key: DayCompleteness; fill: string; label: string }[];

const fillOf = new Map(shades.map(({ key, fill }) => [key, fill]));

function differenceText(t: Translate, difference: number) {
  if (difference === 0) return t("rhythm.sameAsLastMonth");
  const signed = difference > 0 ? `+${difference}` : `−${Math.abs(difference)}`;
  return t("rhythm.fromLastMonth", { difference: signed });
}

function hasRhythm(rhythm: Rhythm) {
  return (
    rhythm.takenTotal > 0 ||
    rhythm.calendar.some(({ completeness }) => completeness !== "nothingDue")
  );
}

export function YourRhythm({
  person,
  children,
}: {
  person: ShownPerson | undefined;
  children: ReactNode;
}) {
  const rhythm = useRhythm(person?.id);
  const wide = useWideScreen();
  const other = person?.isSelf === false;
  if (!rhythm.data || !hasRhythm(rhythm.data)) {
    return (
      <>
        <NoRhythm rhythm={rhythm} other={other} />
        {children}
      </>
    );
  }
  const lately = (
    <>
      <Numbers rhythm={rhythm.data} other={other} />
      <ThisMonth rhythm={rhythm.data} />
      {other ? null : <Habits />}
    </>
  );
  return wide && children !== null ? (
    <TwoColumns left={lately} right={children} />
  ) : (
    <>
      {lately}
      {children}
    </>
  );
}

function NoRhythm({ rhythm, other }: { rhythm: ReturnType<typeof useRhythm>; other: boolean }) {
  const { t } = useLanguage();
  const offline = useIsOffline();
  if (rhythm.isPending && offline) {
    return (
      <Section>
        <Text variant="quiet">{t(other ? "reports.notSaved" : "rhythm.notSaved")}</Text>
      </Section>
    );
  }
  if (rhythm.isPending) return <Loading label={t(other ? "people.rhythm" : "rhythm.title")} />;
  if (!rhythm.data) {
    return (
      <ErrorState
        title={t(other ? "reports.didntLoad" : "rhythm.didntLoad")}
        retryLabel={t("app.retry")}
        onRetry={() => void rhythm.refetch()}
      />
    );
  }
  return other ? <EmptyState title={t("people.noRhythm")} /> : null;
}

export function Stat({ value, label }: { value: string; label: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} className="flex-1 gap-0.5">
      <Text variant="heading">{value}</Text>
      <Text variant="quiet">{label}</Text>
    </View>
  );
}

function Numbers({ rhythm, other }: { rhythm: Rhythm; other: boolean }) {
  const { t, locale } = useLanguage();
  return (
    <Section>
      <View className="gap-4 py-2">
        <View className="flex-row gap-4">
          <Stat value={String(rhythm.streak.current)} label={t("rhythm.currentStreak")} />
          <Stat
            value={String(rhythm.streak.longest)}
            label={t(other ? "people.longestStreak" : "rhythm.longestStreak")}
          />
        </View>
        <View className="flex-row gap-4">
          <Stat
            value={rhythm.onTimePercent === null ? "–" : `${rhythm.onTimePercent}%`}
            label={t("reports.onTime")}
          />
          <Stat value={String(rhythm.takenTotal)} label={t("rhythm.logged")} />
        </View>
      </View>
      <Calendar days={rhythm.calendar} />
      {rhythm.countsFrom === null ? null : (
        <Text variant="quiet">
          {t("rhythm.countsFrom", { from: calendarDay(locale, rhythm.countsFrom) })}
        </Text>
      )}
    </Section>
  );
}

function weeksOf(days: readonly RhythmDay[]) {
  const first = days[0];
  const lead = first ? new Date(`${first.date}T00:00:00Z`).getUTCDay() : 0;
  const cells: (RhythmDay | null)[] = [...Array.from({ length: lead }, () => null), ...days];
  const weeks: (RhythmDay | null)[][] = [];
  for (let start = 0; start < cells.length; start += daysInWeek) {
    weeks.push(cells.slice(start, start + daysInWeek));
  }
  return weeks;
}

function Calendar({ days }: { days: readonly RhythmDay[] }) {
  const { t, locale } = useLanguage();
  const count = (key: DayCompleteness) =>
    days.filter(({ completeness }) => completeness === key).length;
  const label = t("rhythm.calendarLabel", {
    all: count("all"),
    some: count("some"),
    none: count("none"),
  });
  return (
    <View className="gap-2 pt-2 pb-1">
      <View accessible accessibilityRole="image" accessibilityLabel={label} className="gap-1.5">
        <View className="flex-row gap-1">
          {weeksOf(days).map((week) => (
            <View key={week.find((day) => day !== null)?.date} className="flex-1 gap-1">
              {Array.from({ length: daysInWeek }, (_, index) => {
                const day = week[index];
                return (
                  <View
                    key={index}
                    className={`aspect-square rounded-[3px] ${day ? fillOf.get(day.completeness) : ""}`}
                  />
                );
              })}
            </View>
          ))}
        </View>
        <View aria-hidden className="flex-row justify-between gap-3">
          <Text variant="quiet">{calendarDay(locale, days.at(0)?.date ?? "")}</Text>
          <Text variant="quiet">{calendarDay(locale, days.at(-1)?.date ?? "")}</Text>
        </View>
      </View>
      <View aria-hidden className="flex-row flex-wrap gap-x-4 gap-y-1.5 pt-1">
        {shades.map(({ key, fill, label: shade }) => (
          <View key={key} className="flex-row items-center gap-1.5">
            <View className={`size-3 rounded-[3px] ${fill}`} />
            <Text variant="quiet">{t(shade)}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function ThisMonth({ rhythm }: { rhythm: Rhythm }) {
  const { t } = useLanguage();
  if (rhythm.months.byMedicine.length === 0) return null;
  return (
    <Section title={t("rhythm.thisMonth")}>
      {rhythm.months.byMedicine.map((entry) => (
        <View key={entry.medicineId} className="py-2">
          <View className="flex-row items-center gap-3">
            <View className="flex-1">
              <Text variant="label">{entry.name}</Text>
            </View>
            <Text variant="amount">
              {t("reports.onTimePercent", { percent: entry.onTimePercent })}
            </Text>
          </View>
          {entry.difference === null ? null : (
            <View className="items-end">
              <Text variant="quiet">{differenceText(t, entry.difference)}</Text>
            </View>
          )}
        </View>
      ))}
    </Section>
  );
}
