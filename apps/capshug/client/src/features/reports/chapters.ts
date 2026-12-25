import type { RhythmChapter, RhythmProfile } from "@capshug/contracts";
import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import { mutationOptions } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { rhythmProfileKey } from "./keys.ts";

export const [, useRhythmProfile] = capshug.query(rhythmProfileKey, (client, signal) =>
  client.rhythmProfile(signal),
);

async function writeChapterSentences(
  client: CapshugClient,
  chapter: RhythmChapter,
): Promise<RhythmChapter> {
  if (chapter.sentences !== null) return chapter;
  return client.writeChapter(chapter.milestone);
}

function writeChapterMutationOptions(client: CapshugClient) {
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

export const useWriteChapter = capshug.change(writeChapterMutationOptions);
