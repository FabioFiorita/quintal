import { useAchievements, useIsOffline } from "@capshug/client";
import {
  achievementTracks,
  badgeTargets,
  type Achievements as Earned,
  type Badge,
} from "@capshug/contracts";
import type { Locale, Translate } from "@capshug/i18n";
import { View } from "react-native";
import { ErrorState, Icon, Loading, StackedBar, Text, useLanguage } from "../../ui/index.ts";
import { Section } from "../today/dose-line.tsx";

const targetOf = new Map(badgeTargets.map((entry) => [entry.badge, entry]));

export function badgeText(t: Translate, badge: Badge) {
  const { track, target } = targetOf.get(badge)!;
  return t(`achievements.${track}`, { target });
}

export function Medal({ badge }: { badge: Badge }) {
  const streak = targetOf.get(badge)?.track === "onTimeStreak";
  return (
    <View aria-hidden className="size-10 items-center justify-center rounded-full bg-selected/15">
      <Icon name={streak ? "streak" : "award"} tone="brand" />
    </View>
  );
}

function earnedDay(locale: Locale, instant: string) {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(new Date(instant));
}

export function Achievements() {
  const { t } = useLanguage();
  const achievements = useAchievements();
  const offline = useIsOffline();
  if (achievements.isPending && offline) {
    return (
      <Section title={t("achievements.title")}>
        <Text variant="quiet">{t("achievements.notSaved")}</Text>
      </Section>
    );
  }
  if (achievements.isPending) return <Loading label={t("achievements.title")} />;
  if (!achievements.data) {
    return (
      <ErrorState
        title={t("achievements.didntLoad")}
        retryLabel={t("app.retry")}
        onRetry={() => void achievements.refetch()}
      />
    );
  }
  return <Badges achievements={achievements.data} />;
}

function Badges({ achievements }: { achievements: Earned }) {
  const { t, locale } = useLanguage();
  const earned = achievements.earned.toReversed();
  const next = achievementTracks.flatMap((track) => {
    const { current, next: upcoming } = achievements.progress[track];
    return upcoming ? [{ track, current, ...upcoming }] : [];
  });
  return (
    <Section title={t("achievements.title")}>
      {earned.map(({ badge, earnedAt }) => (
        <View key={badge} className="flex-row items-center gap-3 py-1.5">
          <Medal badge={badge} />
          <View className="min-w-0 flex-1 gap-0.5">
            <Text variant="label">{badgeText(t, badge)}</Text>
            <Text variant="quiet">
              {t("achievements.earnedOn", { date: earnedDay(locale, earnedAt) })}
            </Text>
          </View>
        </View>
      ))}
      {next.length > 0 ? (
        <View className="gap-3 pt-2">
          {earned.length > 0 ? <Text variant="label">{t("achievements.next")}</Text> : null}
          {next.map(({ track, badge, target, current }) => {
            const name = badgeText(t, badge);
            const progress = t("achievements.progress", { current, target });
            return (
              <View key={track} className="gap-1.5">
                <View className="flex-row items-center gap-3">
                  <View className="flex-1">
                    <Text variant="quiet">{name}</Text>
                  </View>
                  <Text variant="quiet">{progress}</Text>
                </View>
                <StackedBar
                  parts={[{ value: current, tone: "primary" }]}
                  of={target}
                  label={`${name}: ${progress}`}
                />
              </View>
            );
          })}
        </View>
      ) : null}
    </Section>
  );
}
