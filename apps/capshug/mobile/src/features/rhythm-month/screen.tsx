import { useRhythmMonth, useWriteMonth } from "@capshug/client";
import type { RhythmMonth } from "@capshug/contracts";
import { Stack } from "expo-router";
import { ScrollView, View } from "react-native";
import { NotLoaded, readableWidth, Text, useLanguage } from "../../ui/index.ts";
import { badgeText, Medal } from "../reports/achievements.tsx";
import { Stat } from "../reports/rhythm.tsx";
import { Facts } from "../rhythm-chapter/facts.tsx";
import { Section } from "../today/dose-line.tsx";
import { monthDifference, monthTitle } from "./wording.ts";

export function RhythmMonthScreen({ month }: { month: string }) {
  const { t, locale } = useLanguage();
  const summary = useRhythmMonth(month);
  const title = monthTitle(locale, month);
  if (!summary.data) {
    return (
      <NotLoaded
        loads={[summary]}
        label={title}
        notSaved={t("rhythm.notSaved")}
        problem={() => t("rhythm.monthDidntLoad")}
      />
    );
  }
  return <Summary summary={summary.data} title={title} />;
}

function Summary({ summary, title }: { summary: RhythmMonth; title: string }) {
  const { t, locale } = useLanguage();
  const { month, facts, sentences } = summary;
  const write = useWriteMonth(month);
  return (
    <>
      <Stack.Screen options={{ title }} />
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName={`${readableWidth} gap-3 px-4 pt-3 pb-10`}
        contentInsetAdjustmentBehavior="automatic"
      >
        <View className="gap-1 py-2">
          <View className="flex-row gap-4">
            <Stat value={`${summary.onTimePercent}%`} label={t("reports.onTime")} />
            <Stat value={String(summary.bestStreak)} label={t("rhythm.monthBestStreak")} />
          </View>
          <Text variant="quiet">
            {t("rhythm.monthOnTime", { onTime: summary.onTime, due: summary.due })}
          </Text>
          {summary.difference === null ? null : (
            <Text variant="quiet">{monthDifference(t, locale, month, summary.difference)}</Text>
          )}
        </View>
        {facts.length > 0 ? (
          <Facts id={month} facts={facts} sentences={sentences} onWrite={write.mutate} />
        ) : null}
        {summary.badges.length > 0 ? (
          <Section title={t("achievements.title")}>
            {summary.badges.map((badge) => (
              <View key={badge} className="flex-row items-center gap-3 py-1.5">
                <Medal badge={badge} />
                <Text variant="label">{badgeText(t, badge)}</Text>
              </View>
            ))}
          </Section>
        ) : null}
      </ScrollView>
    </>
  );
}
