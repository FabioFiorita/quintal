import { useTrackingAccess } from "../paywall/gate.ts";
import { useAiChoice } from "@quintal/ai/client";
import { useRhythmMonth, useWriteMonth } from "@capshug/client";
import type { RhythmMonth } from "@capshug/contracts";
import { Stack } from "expo-router";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  ErrorState,
  Loading,
  readableWidth,
  Text,
  useLanguage,
  useWhenReady,
} from "../../ui/index.ts";
import { badgeText, Medal } from "../reports/achievements.tsx";
import { Stat } from "../reports/rhythm.tsx";
import { FactLine } from "../rhythm-chapter/screen.tsx";
import { factLine } from "../rhythm-chapter/wording.ts";
import { Section } from "../today/dose-line.tsx";
import { monthDifference, monthTitle } from "./wording.ts";

export function RhythmMonthScreen({ month }: { month: string }) {
  const { t, locale } = useLanguage();
  const summary = useRhythmMonth(month);
  const title = monthTitle(locale, month);
  if (summary.isPending) return <Loading label={title} />;
  if (!summary.data) {
    return (
      <ErrorState
        title={t("rhythm.monthDidntLoad")}
        retryLabel={t("app.retry")}
        onRetry={() => void summary.refetch()}
      />
    );
  }
  return <Summary summary={summary.data} title={title} />;
}

function useWritten(summary: RhythmMonth) {
  const { locale } = useLanguage();
  const { aiChoice } = useIntegrations();
  const choice = useAiChoice(aiChoice);
  const write = useWriteMonth();
  const { canWriteSummary } = useTrackingAccess();
  const unwritten =
    canWriteSummary && choice?.consented && summary.sentences === null
      ? `${summary.month}:${locale}`
      : undefined;
  useWhenReady(unwritten, () => write.mutate(summary));
}

function Summary({ summary, title }: { summary: RhythmMonth; title: string }) {
  const { t, locale } = useLanguage();
  const [open, setOpen] = useState<number | null>(null);
  useWritten(summary);
  const lines = summary.sentences ?? summary.facts.map((fact) => factLine(t, locale, fact));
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
            <Text variant="quiet">
              {monthDifference(t, locale, summary.month, summary.difference)}
            </Text>
          )}
        </View>
        {summary.facts.length > 0 ? (
          <View className="overflow-hidden rounded-2xl border border-border bg-card">
            {summary.facts.map((fact, index) => (
              <FactLine
                key={fact.kind}
                line={lines[index] ?? factLine(t, locale, fact)}
                days={fact.days}
                first={index === 0}
                open={open === index}
                onPress={() => setOpen(open === index ? null : index)}
              />
            ))}
          </View>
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
