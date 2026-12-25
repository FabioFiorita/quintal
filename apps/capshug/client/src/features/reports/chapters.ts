import type { ChapterMilestone, RhythmProfile } from "@capshug/contracts";
import type { AiPermission } from "@quintal/ai/client";
import { settleCachedQuery, startCachedChange } from "@quintal/api/client";
import { mutationOptions } from "@tanstack/react-query";
import type { CapshugClient } from "../../client.ts";
import { capshug } from "../../product.ts";
import { rhythmProfileKey } from "./keys.ts";

export const [, useRhythmProfile] = capshug.query(rhythmProfileKey, (client, signal) =>
  client.rhythmProfile(signal),
);

function writeChapterMutationOptions(client: CapshugClient, milestone: ChapterMilestone) {
  return mutationOptions({
    mutationFn: (permission: AiPermission) => client.writeChapter(milestone, permission),
    onMutate: (_permission, { client: queryClient }) => startCachedChange(queryClient),
    onSuccess: (written, _permission, before, { client: queryClient }) => {
      const profile = queryClient.getQueryData<RhythmProfile>(rhythmProfileKey);
      if (profile === undefined) return;
      settleCachedQuery(queryClient, rhythmProfileKey, before, {
        ...profile,
        chapters: profile.chapters.map((chapter) =>
          chapter.milestone === milestone ? written : chapter,
        ),
      });
    },
  });
}

export const useWriteChapter = capshug.change(writeChapterMutationOptions);
