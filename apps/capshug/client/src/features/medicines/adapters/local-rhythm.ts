import type { DeviceLanguage } from "@capshug/contracts";
import type { MonthSummary, RhythmStore } from "@capshug/server/domain";

export function localRhythm(takenTimes: RhythmStore["takenTimes"]) {
  let chapters: Awaited<ReturnType<RhythmStore["chapters"]>> = [];
  let chapterSentencesKept: { milestone: number; language: DeviceLanguage; sentences: string[] }[] =
    [];

  let months: MonthSummary[] = [];
  let monthSentencesKept: { month: string; language: DeviceLanguage; sentences: string[] }[] = [];

  const rhythmStore: RhythmStore = {
    takenTimes,
    chapters: async () => [...chapters].sort((a, b) => b.milestone - a.milestone),
    async unlock(_accountId, chapter) {
      if (chapters.some(({ milestone }) => milestone === chapter.milestone)) return false;
      chapters = [...chapters, chapter];
      return true;
    },
    sentences: async (_accountId, language) =>
      new Map(
        chapterSentencesKept
          .filter((kept) => kept.language === language)
          .map(({ milestone, sentences }) => [milestone, sentences]),
      ),
    async keepSentences(_accountId, { milestone, language, sentences }) {
      if (
        chapterSentencesKept.some(
          (kept) => kept.milestone === milestone && kept.language === language,
        )
      ) {
        return;
      }
      chapterSentencesKept = [...chapterSentencesKept, { milestone, language, sentences }];
    },
    month: async (_accountId, month) => months.find((kept) => kept.month === month),
    async keepMonth(_accountId, summary) {
      if (months.some(({ month }) => month === summary.month)) return false;
      months = [...months, summary];
      return true;
    },
    monthSentences: async (_accountId, month, language) =>
      monthSentencesKept.find((kept) => kept.month === month && kept.language === language)
        ?.sentences,
    async keepMonthSentences(_accountId, { month, language, sentences }) {
      if (monthSentencesKept.some((kept) => kept.month === month && kept.language === language)) {
        return;
      }
      monthSentencesKept = [...monthSentencesKept, { month, language, sentences }];
    },
  };

  return {
    rhythmStore,
    forgetRhythm: () => {
      chapters = [];
      chapterSentencesKept = [];
      months = [];
      monthSentencesKept = [];
    },
  };
}
