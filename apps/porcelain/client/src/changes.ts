import type {
  AddComment,
  Changes,
  ChangeScope,
  ClaimCheck,
  Decide,
  ReviewFiles,
  ReviewSettings,
} from "@porcelain/contracts";
import {
  changeCachedQuery,
  refreshAfterLastChange,
  restoreCachedQuery,
  type CachedChange,
} from "@quintal/api/client";
import {
  useIsMutating,
  useMutationState,
  type QueryClient,
  type QueryKey,
} from "@tanstack/react-query";
import { change } from "./product.ts";
import { keys } from "./queries.ts";

const refresh =
  (...queryKeys: readonly QueryKey[]) =>
  async (_data: unknown, _error: unknown, _sent: unknown, _made: unknown, context: Refreshing) => {
    await Promise.all(
      queryKeys.map((queryKey) => context.client.invalidateQueries({ queryKey: [...queryKey] })),
    );
  };

interface Refreshing {
  readonly client: QueryClient;
}

const checking = (topicId: string) => ["check", topicId] as const;

export const useRecheck = change((client, topicId: string) => ({
  mutationKey: checking(topicId),
  mutationFn: async (claimIds: readonly string[]) => {
    const { results } = await client.recheck(topicId, [...claimIds]);
    return results;
  },
  onSettled: refresh(keys.topic(topicId), keys.topics),
}));

export function useBeingChecked(topicId: string) {
  const sent = useMutationState({
    filters: { mutationKey: checking(topicId), status: "pending" },
    select: ({ state }) => state.variables as readonly string[],
  });
  return new Set(sent.flat());
}

export function useCheckProblem(topicId: string) {
  const problems = useMutationState({
    filters: { mutationKey: checking(topicId), status: "success" },
    select: ({ state }) => (state.data as ClaimCheck[]).find(({ problem }) => problem)?.problem,
  });
  return problems.at(-1) ?? undefined;
}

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

const grouping = (topicId: string) => ["group", topicId] as const;

export const useGroupChanges = change((client, topicId: string) => ({
  mutationKey: grouping(topicId),
  mutationFn: (again: boolean) => client.groupChanges(topicId, again),
  onSettled: refresh([...keys.topic(topicId), "changes"]),
}));

export const useIsGrouping = (topicId: string) =>
  useIsMutating({ mutationKey: grouping(topicId) }) > 0;

export const looking = (projectId: string) => ["look", projectId] as const;

export const useLookAt = change((client, projectId: string) => ({
  mutationKey: looking(projectId),
  mutationFn: (area: string) => client.lookAt(projectId, area),
  onSettled: refresh(keys.samples(projectId)),
}));

export const lookingAtChange = (topicId: string) => ["look at change", topicId] as const;

export const useLookAtChange = change((client, topicId: string) => ({
  mutationKey: lookingAtChange(topicId),
  mutationFn: () => client.lookAtChange(topicId),
  onSettled: refresh([...keys.topic(topicId), "samples"]),
}));

export type Verdict = Omit<Decide, "headSha">;

export const useDecide = change((client, topicId: string, headSha: string) => ({
  mutationFn: ({ claimId, decision }: { claimId: string; decision: Verdict | null }) =>
    decision
      ? client.decide(topicId, claimId, { ...decision, headSha })
      : client.undecide(topicId, claimId),
  onSettled: refresh(keys.topic(topicId)),
}));

export const useSend = change((client, topicId: string) => ({
  mutationFn: () => client.send(topicId, {}),
  onSettled: refresh(keys.topic(topicId)),
}));

const refreshComments = (topicId: string) =>
  refresh(keys.detail(topicId), [...keys.topic(topicId), "deliveries"]);

export interface WrittenComment extends AddComment {
  readonly commentId?: string | undefined;
}

export const useWriteComment = change((client, topicId: string) => ({
  mutationFn: ({ commentId, target, body }: WrittenComment) =>
    commentId === undefined
      ? client.addComment(topicId, { target, body })
      : client.changeComment(topicId, commentId, { body }),
  onSettled: refreshComments(topicId),
}));

export const useSettleComment = change((client, topicId: string) => ({
  mutationFn: ({ commentId, done }: { commentId: string; done: boolean }) =>
    client.changeComment(topicId, commentId, { done }),
  onSettled: refreshComments(topicId),
}));

export const useSeeComment = change((client, topicId: string) => ({
  mutationFn: (commentId: string) => client.changeComment(topicId, commentId, { seen: true }),
  onSettled: refreshComments(topicId),
}));

const sendingComment = (topicId: string) => ["send comment", topicId] as const;

export const useSendComment = change((client, topicId: string) => ({
  mutationKey: sendingComment(topicId),
  mutationFn: (commentId: string) => client.send(topicId, { commentIds: [commentId] }),
  onSettled: refreshComments(topicId),
}));

export function useCommentsBeingSent(topicId: string): ReadonlySet<string> {
  return new Set(
    useMutationState({
      filters: { mutationKey: sendingComment(topicId), status: "pending" },
      select: ({ state }) => state.variables as string,
    }),
  );
}

const approving = (topicId: string) => ["approve", topicId] as const;

export const useApprove = change((client, topicId: string) => ({
  mutationKey: approving(topicId),
  mutationFn: (headSha: string) => client.approve(topicId, { headSha }),
  onSettled: refresh(keys.topics, keys.detail(topicId), [...keys.topic(topicId), "deliveries"]),
}));

export const useIsApproving = (topicId: string) =>
  useIsMutating({ mutationKey: approving(topicId) }) > 0;

export const usePull = change((client, topicId: string) => ({
  mutationFn: () => client.pull(topicId),
  onSettled: refresh(keys.topic(topicId), keys.canPull(topicId)),
}));

export const useArchive = change((client, topicId: string) => ({
  mutationFn: (archived: boolean) => client.archive(topicId, archived),
  onSettled: refresh(keys.topics, keys.topic(topicId)),
}));

export const useLabel = change((client, topicId: string) => ({
  mutationFn: (labels: readonly string[]) => client.label(topicId, [...labels]),
  onSettled: refresh(keys.topics, keys.topic(topicId)),
}));

export const useRemoveReview = change((client, topicId: string) => ({
  mutationFn: () => client.remove(topicId),
  onSettled: refresh(keys.topics),
}));

export const useSaveSettings = change((client) => ({
  mutationFn: (settings: ReviewSettings) => client.saveSettings(settings),
  onMutate: (settings: ReviewSettings, context: Refreshing) =>
    changeCachedQuery<ReviewSettings>(context.client, keys.settings, () => settings),
  onError: (
    _error: unknown,
    _settings: ReviewSettings,
    made: CachedChange<ReviewSettings> | undefined,
    context: Refreshing,
  ) => restoreCachedQuery(context.client, keys.settings, made),
  onSettled: refresh(keys.settings),
}));
