import { useRhythmProfile, useWriteChapter } from "@capshug/client";
import type { RhythmChapter } from "@capshug/contracts";
import { Stack } from "expo-router";
import { ScrollView } from "react-native";
import { NotLoaded, readableWidth, useLanguage } from "../../ui/index.ts";
import { Facts } from "./facts.tsx";
import { dosesCount } from "./wording.ts";

export function RhythmChapterScreen({ milestone }: { milestone: number }) {
  const { t, locale } = useLanguage();
  const profile = useRhythmProfile();
  const chapter = profile.data?.chapters.find((found) => found.milestone === milestone);
  const title = t("rhythm.chapter", { doses: dosesCount(locale, milestone) });
  if (!chapter) {
    return (
      <NotLoaded
        loads={[profile]}
        label={title}
        notSaved={t("rhythm.notSaved")}
        problem={() => t("rhythm.chapterDidntLoad")}
      />
    );
  }
  return <Chapter chapter={chapter} title={title} />;
}

function Chapter({ chapter, title }: { chapter: RhythmChapter; title: string }) {
  const { milestone, facts, sentences } = chapter;
  const write = useWriteChapter(milestone);
  return (
    <>
      <Stack.Screen options={{ title }} />
      <ScrollView
        className="flex-1 bg-background"
        contentContainerClassName={`${readableWidth} gap-3 px-4 pt-3 pb-10`}
        contentInsetAdjustmentBehavior="automatic"
      >
        <Facts id={milestone} facts={facts} sentences={sentences} onWrite={write.mutate} />
      </ScrollView>
    </>
  );
}
