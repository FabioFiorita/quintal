import { useRhythmProfile } from "@capshug/client";
import type { RhythmProfile } from "@capshug/contracts";
import { calendarDay } from "@capshug/i18n/dates";
import { useRouter } from "expo-router";
import { Pressable, View } from "react-native";
import { localDate } from "../../ui/dates.ts";
import { Icon, Text, useLanguage } from "../../ui/index.ts";
import { dosesCount } from "../rhythm-chapter/wording.ts";
import { Section } from "../today/dose-line.tsx";

export function Habits() {
  const { t } = useLanguage();
  const profile = useRhythmProfile();
  if (!profile.data || profile.data.takenTotal === 0) return null;
  return (
    <Section title={t("rhythm.habits")}>
      <Progress profile={profile.data} />
      {profile.data.chapters.map(({ milestone, unlockedAt }) => (
        <ChapterRow
          key={milestone}
          milestone={milestone}
          unlockedOn={localDate(Date.parse(unlockedAt))}
        />
      ))}
    </Section>
  );
}

function Progress({ profile }: { profile: RhythmProfile }) {
  const { t, locale } = useLanguage();
  if (profile.next === null) return null;
  const { milestone } = profile.next;
  const words = {
    taken: dosesCount(locale, profile.takenTotal),
    milestone: dosesCount(locale, milestone),
  };
  const label =
    profile.chapters.length === 0
      ? t("rhythm.toFirstChapter", words)
      : t("rhythm.toNextChapter", words);
  const share = Math.min(1, profile.takenTotal / milestone);
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max: milestone, now: profile.takenTotal }}
      className="gap-2 py-2"
    >
      <Text variant="quiet">{label}</Text>
      <View className="h-2 overflow-hidden rounded-full bg-muted">
        <View className="h-full rounded-full bg-selected" style={{ width: `${share * 100}%` }} />
      </View>
    </View>
  );
}

function ChapterRow({ milestone, unlockedOn }: { milestone: number; unlockedOn: string }) {
  const { t, locale } = useLanguage();
  const router = useRouter();
  const title = t("rhythm.chapter", { doses: dosesCount(locale, milestone) });
  const date = calendarDay(locale, unlockedOn);
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${title}, ${date}`}
      onPress={() => router.navigate(`/rhythm/${milestone}`)}
      className="min-h-12 flex-row items-center gap-3 border-t border-border py-2 active:opacity-70"
    >
      <View className="flex-1">
        <Text variant="label">{title}</Text>
      </View>
      <Text variant="quiet">{date}</Text>
      <Icon name="next" size={18} tone="quiet" />
    </Pressable>
  );
}
