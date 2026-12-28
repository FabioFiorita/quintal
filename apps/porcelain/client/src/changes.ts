import type {
  AddComment,
  AskHistory,
  Changes,
  ChangeScope,
  ChooseFile,
  ClaimCheck,
  CreateProject,
  Decide,
  FileLayout,
  FilesFound,
  ReviewFiles,
  SendToAgent,
  SuggestLayout,
  UpdateProject,
  WriteFile,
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
  type MutationState,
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

export const useAddProject = change((client) => ({
  mutationFn: (project: CreateProject) => client.addProject(project),
  onSettled: refresh(keys.projects, keys.repositories),
}));

export const useFirstLook = change((client, projectId: string) => ({
  mutationFn: async ({ title, question }: { title: string; question: AskHistory | undefined }) => {
    const topic = await client.saveTopic({ projectId, slug: "first-look", title });
    const answer = question && (await client.askHistory(topic.id, question));
    return { topic, answer };
  },
  onSettled: refresh(keys.topics),
}));

const updating = (projectId: string) => ["project", projectId] as const;

export const useUpdateProject = change((client, projectId: string) => ({
  mutationKey: updating(projectId),
  mutationFn: (changes: UpdateProject) => client.updateProject(projectId, changes),
  onSettled: refresh(keys.projects, ["topic"]),
}));

export const useIsUpdating = (projectId: string) =>
  useIsMutating({ mutationKey: updating(projectId) }) > 0;

export const useSyncTopic = change((client, topicId: string) => ({
  mutationFn: () => client.syncTopic(topicId),
}));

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
    files: changes.files.map((file) => (marked.has(file.path) ? { ...file, reviewed } : file)),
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

export type Verdict = Omit<Decide, "headSha">;

export const useDecide = change((client, topicId: string, headSha: string) => ({
  mutationFn: ({ claimId, decision }: { claimId: string; decision: Verdict | null }) =>
    decision
      ? client.decide(topicId, claimId, { ...decision, headSha })
      : client.undecide(topicId, claimId),
  onSettled: refresh(keys.topic(topicId)),
}));

export const useSend = change((client, topicId: string) => ({
  mutationFn: (message: SendToAgent) => client.send(topicId, message),
  onSettled: refresh(keys.topic(topicId)),
}));

const refreshComments = (topicId: string) =>
  refresh([...keys.topic(topicId), "detail"], [...keys.topic(topicId), "deliveries"]);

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
  mutationFn: (commentId: string) => client.send(topicId, { commentIds: [commentId], message: "" }),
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

const asking = (topicId: string) => ["ask", topicId] as const;

export const useAskHistory = change((client, topicId: string) => ({
  mutationKey: asking(topicId),
  mutationFn: (question: AskHistory) => client.askHistory(topicId, question),
  onSettled: refresh([...keys.topic(topicId), "history"]),
}));

export const useIsAsking = (topicId: string) => useIsMutating({ mutationKey: asking(topicId) }) > 0;

const askingFiles = (topicId: string) => ["ask files", topicId] as const;

export const useAskFiles = change((client, topicId: string) => ({
  mutationKey: askingFiles(topicId),
  mutationFn: (question: string) => client.askFiles(topicId, question),
  gcTime: 60 * 60 * 1000,
}));

export const useAskedFiles = (topicId: string) =>
  useMutationState({
    filters: { mutationKey: askingFiles(topicId) },
    select: ({ state }) => state as MutationState<FilesFound, Error, string>,
  });

const withChoice = (layout: FileLayout, { path, place }: ChooseFile): FileLayout => ({
  ...layout,
  choices: [
    ...layout.choices.filter((choice) => choice.path !== path),
    { path, place, by: "person" },
  ],
});

const choosing = (projectId: string) => ["choose file", projectId] as const;

export const useChooseFile = change((client, projectId: string) => ({
  mutationKey: choosing(projectId),
  mutationFn: (choice: ChooseFile) => client.chooseFile(projectId, choice),
  onMutate: (choice: ChooseFile, context: Refreshing) =>
    changeCachedQuery<FileLayout>(context.client, keys.fileLayout(projectId), (known) =>
      withChoice(known, choice),
    ),
  onError: (
    _error: unknown,
    _choice: ChooseFile,
    made: CachedChange<FileLayout> | undefined,
    context: Refreshing,
  ) => restoreCachedQuery(context.client, keys.fileLayout(projectId), made),
  onSettled: (
    _data: unknown,
    _error: unknown,
    _choice: ChooseFile,
    _made: unknown,
    context: Refreshing,
  ) =>
    refreshAfterLastChange(context.client, choosing(projectId), () =>
      context.client.invalidateQueries({ queryKey: keys.fileLayout(projectId) }),
    ),
}));

const organizing = (projectId: string) => ["organize files", projectId] as const;

export const useSuggestLayout = change((client, projectId: string) => ({
  mutationKey: organizing(projectId),
  mutationFn: (asked: SuggestLayout) => client.suggestLayout(projectId, asked),
  onSettled: refresh(keys.fileLayout(projectId)),
}));

export const useIsOrganizing = (projectId: string) =>
  useIsMutating({ mutationKey: organizing(projectId) }) > 0;

export const useAcceptLayout = change((client, projectId: string) => ({
  mutationFn: (accepted: readonly string[]) => client.acceptLayout(projectId, [...accepted]),
  onSettled: refresh(keys.fileLayout(projectId)),
}));

export const useSaveFile = change((client, topicId: string) => ({
  mutationFn: (file: WriteFile) => client.saveFile(topicId, file),
  onSettled: refresh(keys.topic(topicId)),
}));

export const usePull = change((client, topicId: string) => ({
  mutationFn: () => client.pull(topicId),
  onSettled: refresh(keys.topic(topicId)),
}));

export const usePush = change((client, topicId: string) => ({
  mutationFn: () => client.push(topicId),
  onSettled: refresh(keys.topic(topicId)),
}));

export const useCommitChanges = change((client, topicId: string) => ({
  mutationFn: (message: string) => client.commit(topicId, message),
  onSettled: refresh(keys.topic(topicId)),
}));

export const useDiscard = change((client, topicId: string) => ({
  mutationFn: (paths: readonly string[]) => client.discard(topicId, [...paths]),
  onSettled: refresh(keys.topic(topicId)),
}));

export const useConnect = change((client) => ({
  gcTime: 0,
  mutationFn: (token: string) => client.openSession(token),
  onSettled: async (_data, error, _token, _made, context) => {
    if (!error) await context.client.invalidateQueries({ queryKey: keys.machine });
  },
}));

export const useDisconnect = change((client) => ({
  mutationFn: () => client.closeSession(),
  onSettled: refresh(keys.machine),
}));
