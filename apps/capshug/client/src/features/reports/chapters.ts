import {
  chapterWritingRequest,
  type ChapterFact,
  type ReportLanguage,
  type RhythmChapter,
  type RhythmProfile,
} from "@capshug/contracts";
import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import type { AppleModel } from "@quintal/ai/apple";
import { mutationOptions, queryOptions, useMutation, useQuery } from "@tanstack/react-query";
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

export async function writeWithApple(
  apple: AppleModel | undefined,
  facts: readonly ChapterFact[],
  language: ReportLanguage,
) {
  try {
    if (apple === undefined || !(await apple.isAvailable())) return null;
    const { sentences } = await apple.generate(chapterWritingRequest(facts, language));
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
  const sentences = await writeWithApple(apple, chapter.facts, language);
  return client.writeChapter(chapter.milestone, { sentences });
}

export interface WriteChapterVariables {
  readonly chapter: RhythmChapter;
  readonly language: ReportLanguage;
}

export function writeChapterMutationOptions(client: CapshugClient, apple: AppleModel | undefined) {
  return mutationOptions({
    mutationFn: ({ chapter, language }: WriteChapterVariables) =>
      writeChapterSentences(client, apple, chapter, language),
    onMutate: (_variables, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (written: RhythmChapter, _variables, before, { client: queryClient }) => {
      const profile = queryClient.getQueryData<RhythmProfile>(rhythmProfileKey);
      if (profile === undefined) return;
      settleCachedQuery(queryClient, rhythmProfileKey, before, {
        ...profile,
        chapters: profile.chapters.map((chapter) =>
          chapter.milestone === written.milestone ? written : chapter,
        ),
      });
    },
  });
}

export function useWriteChapter(apple: AppleModel | undefined) {
  return useMutation(writeChapterMutationOptions(useCapshugClient(), apple));
}
