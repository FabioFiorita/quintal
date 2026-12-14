import type { RhythmChapter, RhythmProfile } from "@capshug/contracts";
import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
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

export async function writeChapterSentences(
  client: CapshugClient,
  chapter: RhythmChapter,
): Promise<RhythmChapter> {
  if (chapter.sentences !== null) return chapter;
  return client.writeChapter(chapter.milestone);
}

export function writeChapterMutationOptions(client: CapshugClient) {
  return mutationOptions({
    mutationFn: (chapter: RhythmChapter) => writeChapterSentences(client, chapter),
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

export function useWriteChapter() {
  return useMutation(writeChapterMutationOptions(useCapshugClient()));
}
