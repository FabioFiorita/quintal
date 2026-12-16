import { useTrackingAccess } from "../paywall/gate.ts";
import { useAiChoice } from "@quintal/ai/client";
import { useRhythmProfile, useWriteChapter } from "@capshug/client";
import type { RhythmChapter } from "@capshug/contracts";
import { Stack } from "expo-router";
import { useState } from "react";
import { Pressable, ScrollView, View } from "react-native";
import { useIntegrations } from "../../integrations/provider.ts";
import {
  ErrorState,
  Icon,
  Loading,
  readableWidth,
  Text,
  useLanguage,
  useWhenReady,
} from "../../ui/index.ts";
import { calendarDay } from "../reports/wording.ts";
import { dosesCount, factLine } from "./wording.ts";

export function RhythmChapterScreen({ milestone }: { milestone: number }) {
  const { t, locale } = useLanguage();
  const profile = useRhythmProfile();
  const chapter = profile.data?.chapters.find((found) => found.milestone === milestone);
  const title = t("rhythm.chapter", { doses: dosesCount(locale, milestone) });
  if (profile.isPending) return <Loading label={title} />;
  if (!chapter) {
    return (
      <ErrorState
        title={t("rhythm.chapterDidntLoad")}
        retryLabel={t("app.retry")}
        onRetry={() => void profile.refetch()}
      />
    );
  }
  return <Chapter chapter={chapter} title={title} />;
}

function useWritten(chapter: RhythmChapter) {
  const { locale } = useLanguage();
  const { aiChoice } = useIntegrations();
  const choice = useAiChoice(aiChoice);
  const write = useWriteChapter();
  const { canWriteSummary } = useTrackingAccess();
  const unwritten =
    canWriteSummary && choice?.consented && chapter.sentences === null
      ? `${chapter.milestone}:${locale}`
      : undefined;
  useWhenReady(unwritten, () => write.mutate(chapter));
}

function Chapter({ chapter, title }: { chapter: RhythmChapter; title: string }) {
  const { t, locale } = useLanguage();
  const [open, setOpen] = useState<number | null>(null);
  useWritten(chapter);
  const lines = chapter.sentences ?? chapter.facts.map((fact) => factLine(t, locale, fact));
  return (
    <>
      <Stack.Screen options={{ title }} />
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName={`${readableWidth} gap-3 px-4 pt-3 pb-10`}
        contentInsetAdjustmentBehavior="automatic"
      >
        <View className="overflow-hidden rounded-2xl border border-border bg-card">
          {chapter.facts.map((fact, index) => (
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
      </ScrollView>
    </>
  );
}

export function FactLine({
  line,
  days,
  first,
  open,
  onPress,
}: {
  line: string;
  first: boolean;
  days: readonly string[];
  open: boolean;
  onPress: () => void;
}) {
  const { t, locale } = useLanguage();
  return (
    <View className={first ? "" : "border-t border-border"}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityHint={t("rhythm.showDays")}
        onPress={onPress}
        className="min-h-14 flex-row items-center gap-3 px-4 py-3 active:bg-muted"
      >
        <View className="flex-1">
          <Text>{line}</Text>
        </View>
        <Icon name={open ? "minus" : "plus"} size={18} tone="quiet" />
      </Pressable>
      {open ? (
        <View className="flex-row flex-wrap gap-2 px-4 pb-4">
          {days.map((day) => (
            <View key={day} className="rounded-full bg-muted px-3 py-1">
              <Text variant="quiet">{calendarDay(locale, day)}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}
