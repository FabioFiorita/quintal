import type { Changes, ChangeScope, ReviewFiles } from "@porcelain/contracts";
import {
  changeCachedQuery,
  refreshAfterLastChange,
  restoreCachedQuery,
  type CachedChange,
} from "@quintal/api/client";
import { change } from "../../product.ts";
import { keys } from "../../keys.ts";
import { inLine, type Refreshing } from "../../refresh.ts";

const reviewing = (topicId: string, scope: ChangeScope) => ["review", topicId, scope] as const;

interface Reviewed {
  files: readonly ReviewFiles["files"][number][];
  reviewed: boolean;
}

function withReview(changes: Changes, { files, reviewed }: Reviewed): Changes {
  const marked = new Set(files.map(({ path }) => path));
  return {
    ...changes,
    files: changes.files.map((file) =>
      marked.has(file.path) ? { ...file, reviewed, returned: false } : file,
    ),
  };
}

export const useReviewFiles = change((client, topicId: string, scope: ChangeScope) => ({
  ...inLine("files", topicId),
  mutationKey: reviewing(topicId, scope),
  mutationFn: ({ files, reviewed }: Reviewed) =>
    client.reviewFiles(topicId, {
      files: files.map(({ path, fingerprint }) => ({ path, fingerprint })),
      reviewed,
      scope,
    }),
  onMutate: (review: Reviewed, context: Refreshing) =>
    changeCachedQuery<Changes>(context.client, keys.changes(topicId, scope), (known) =>
      withReview(known, review),
    ),
  onError: (
    _error: unknown,
    _review: Reviewed,
    made: CachedChange<Changes> | undefined,
    context: Refreshing,
  ) => restoreCachedQuery(context.client, keys.changes(topicId, scope), made),
  onSettled: (
    _data: unknown,
    _error: unknown,
    _review: Reviewed,
    _made: unknown,
    context: Refreshing,
  ) =>
    refreshAfterLastChange(context.client, reviewing(topicId, scope), () =>
      context.client.invalidateQueries({ queryKey: keys.changes(topicId, scope) }),
    ),
}));
