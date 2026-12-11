import { chapterWritingRequest, type ReportLanguage, type RhythmChapter } from "@capshug/contracts";
import type { AppleModel } from "@quintal/ai/apple";
import { queryOptions, useQuery } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { useCapshugClient } from "../../provider.ts";
import { rhythmProfileKey } from "./keys.ts";

export function rhythmProfileQueryOptions(client: CapshugClient) {
  return queryOptions({
    queryKey: rhythmProfileKey,
    queryFn: ({ signal }) => client.rhythmProfile(signal),
  });
}

export function useRhythmProfile() {
  return useQuery(rhythmProfileQueryOptions(useCapshugClient()));
}

async function writeWithApple(apple: AppleModel, chapter: RhythmChapter, language: ReportLanguage) {
  try {
    if (!(await apple.isAvailable())) return null;
    const { sentences } = await apple.generate(chapterWritingRequest(chapter.facts, language));
    return sentences;
  } catch {
    return null;
  }
}

export async function writeChapterSentences(
  client: CapshugClient,
  apple: AppleModel | undefined,
  chapter: RhythmChapter,
  language: ReportLanguage,
): Promise<RhythmChapter> {
  if (chapter.sentences !== null) return chapter;
  const sentences = apple === undefined ? null : await writeWithApple(apple, chapter, language);
  return client.writeChapter(chapter.milestone, { sentences });
}
