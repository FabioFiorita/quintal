import {
  changesSchema,
  claimChecksSchema,
  claimSchema,
  commentSchema,
  commitDetailSchema,
  commitLogSchema,
  daemonErrorSchema,
  deliveriesSchema,
  deliverySchema,
  discardedSchema,
  fileDiffSchema,
  fileLayoutSchema,
  fileSchema,
  filesFoundSchema,
  gitActionSchema,
  groupingSchema,
  historyAnswerSchema,
  historySchema,
  machineStatusSchema,
  mediaTicketSchema,
  nearbyRepositoriesSchema,
  projectSchema,
  projectsSchema,
  suggestedLayoutSchema,
  topicDetailSchema,
  topicSchema,
  topicsSchema,
  treeSchema,
  type AddComment,
  type AskHistory,
  type ChangeComment,
  type ChangeScope,
  type ChooseFile,
  type CreateProject,
  type Decide,
  type LiveEvent,
  type ReviewFiles,
  type SaveTopic,
  type SendToAgent,
  type SuggestLayout,
  type UpdateProject,
  type WriteFile,
} from "@porcelain/contracts";
import type { PorcelainDaemon } from "@porcelain/daemon";
import { responseReader } from "@quintal/api/client";
import { hc } from "hono/client";
import { ApiError, ContractError } from "./product.ts";
import { readEvents } from "./read-events.ts";

const { read, empty } = responseReader({
  errorSchema: daemonErrorSchema,
  refused: (status, body) => new ApiError(status, body),
  malformed: (status, cause) => new ContractError(status, cause),
});

const logPage = 50;

export type PorcelainClient = ReturnType<typeof createPorcelainClient>;

export function createPorcelainClient({
  address,
  token,
  fetch,
}: {
  address: string;
  token?: string;
  fetch?: typeof globalThis.fetch;
}) {
  const headers: Record<string, string> = token ? { authorization: `Bearer ${token}` } : {};
  const api = hc<PorcelainDaemon>(address, { headers, ...(fetch ? { fetch } : {}) }).api;
  const projectFiles = api.projects[":projectId"].files;
  const topic = api.topics[":topicId"];
  const claim = topic.claims[":claimId"];
  const comment = topic.comments[":commentId"];
  const at = (topicId: string) => ({ param: { topicId } });

  return {
    openSession: async (given: string) =>
      empty(await api.session.$post(undefined, { headers: { authorization: `Bearer ${given}` } })),
    closeSession: async () => empty(await api.session.$delete()),
    machine: async () => read(await api.machine.$get(), machineStatusSchema),
    projects: async () => read(await api.projects.$get(), projectsSchema),
    repositories: async () => read(await api.repositories.$get(), nearbyRepositoriesSchema),
    addProject: async (json: CreateProject) =>
      read(await api.projects.$post({ json }), projectSchema),
    updateProject: async (projectId: string, json: UpdateProject) =>
      read(await api.projects[":projectId"].$patch({ param: { projectId }, json }), projectSchema),
    topics: async () => read(await api.topics.$get(), topicsSchema),
    saveTopic: async (json: SaveTopic) => read(await api.topics.$post({ json }), topicSchema),
    topic: async (topicId: string) => read(await topic.$get(at(topicId)), topicDetailSchema),
    syncTopic: async (topicId: string) => read(await topic.sync.$post(at(topicId)), topicSchema),
    media: async (topicId: string) => {
      const ticket = await read(await topic["media-ticket"].$post(at(topicId)), mediaTicketSchema);
      return `${address}${ticket.path}`;
    },
    checkClaim: async (topicId: string, claimId: string) =>
      read(await claim.verify.$post({ param: { topicId, claimId } }), claimChecksSchema),
    recheck: async (topicId: string, claimIds: string[] | undefined) =>
      read(
        await topic.claims.recheck.$post({ ...at(topicId), json: { claimIds } }),
        claimChecksSchema,
      ),
    decide: async (topicId: string, claimId: string, json: Decide) =>
      read(await claim.decision.$put({ param: { topicId, claimId }, json }), claimSchema),
    undecide: async (topicId: string, claimId: string) =>
      read(await claim.decision.$delete({ param: { topicId, claimId } }), claimSchema),
    addComment: async (topicId: string, json: AddComment) =>
      read(await topic.comments.$post({ ...at(topicId), json }), commentSchema),
    changeComment: async (topicId: string, commentId: string, json: ChangeComment) =>
      read(await comment.$patch({ param: { topicId, commentId }, json }), commentSchema),
    removeComment: async (topicId: string, commentId: string) =>
      empty(await comment.$delete({ param: { topicId, commentId } })),
    send: async (topicId: string, json: SendToAgent) =>
      read(await topic.send.$post({ ...at(topicId), json }), deliverySchema),
    deliveries: async (topicId: string) =>
      read(await topic.deliveries.$get(at(topicId)), deliveriesSchema),
    history: async (topicId: string) => read(await topic.history.$get(at(topicId)), historySchema),
    askHistory: async (topicId: string, json: AskHistory) =>
      read(await topic.history.ask.$post({ ...at(topicId), json }), historyAnswerSchema),
    changes: async (topicId: string, scope: ChangeScope) =>
      read(await topic.changes.$get({ ...at(topicId), query: { scope } }), changesSchema),
    reviewFiles: async (topicId: string, json: ReviewFiles) =>
      empty(await topic.changes.reviewed.$put({ ...at(topicId), json })),
    groupChanges: async (topicId: string, again: boolean) =>
      read(await topic.changes.groups.$post({ ...at(topicId), json: { again } }), groupingSchema),
    fileDiff: async (topicId: string, scope: ChangeScope, path: string, signal?: AbortSignal) =>
      read(
        await topic.changes.file.$get(
          { ...at(topicId), query: { scope, path } },
          { init: signal ? { signal } : {} },
        ),
        fileDiffSchema,
      ),
    tree: async (topicId: string) => read(await topic.tree.$get(at(topicId)), treeSchema),
    file: async (topicId: string, path: string) =>
      read(await topic.file.$get({ ...at(topicId), query: { path } }), fileSchema),
    saveFile: async (topicId: string, json: WriteFile) =>
      read(await topic.file.$put({ ...at(topicId), json }), fileSchema),
    askFiles: async (topicId: string, question: string) =>
      read(await topic.files.ask.$post({ ...at(topicId), json: { question } }), filesFoundSchema),
    fileLayout: async (projectId: string) =>
      read(await projectFiles.$get({ param: { projectId } }), fileLayoutSchema),
    chooseFile: async (projectId: string, json: ChooseFile) =>
      read(await projectFiles.choice.$put({ param: { projectId }, json }), fileLayoutSchema),
    suggestLayout: async (projectId: string, json: SuggestLayout) =>
      read(
        await projectFiles.suggestion.$post({ param: { projectId }, json }),
        suggestedLayoutSchema,
      ),
    acceptLayout: async (projectId: string, accepted: string[]) =>
      read(
        await projectFiles.suggestion.$put({ param: { projectId }, json: { accepted } }),
        fileLayoutSchema,
      ),
    log: async (topicId: string, skip: number) =>
      read(
        await topic.log.$get({
          ...at(topicId),
          query: { limit: String(logPage), skip: String(skip) },
        }),
        commitLogSchema,
      ),
    commitDetail: async (topicId: string, sha: string) =>
      read(await topic.commits[":sha"].$get({ param: { topicId, sha } }), commitDetailSchema),
    pull: async (topicId: string) => read(await topic.pull.$post(at(topicId)), gitActionSchema),
    push: async (topicId: string) => read(await topic.push.$post(at(topicId)), gitActionSchema),
    commit: async (topicId: string, message: string) =>
      read(await topic.commit.$post({ ...at(topicId), json: { message } }), gitActionSchema),
    discard: async (topicId: string, paths: string[]) =>
      read(await topic.discard.$post({ ...at(topicId), json: { paths } }), discardedSchema),
    follow: async (signal: AbortSignal, onEvent: (event: LiveEvent) => void) => {
      const response = await api.events.$get(undefined, { init: { signal } });
      if (!response.ok) return empty(response);
      return readEvents(response, onEvent);
    },
  };
}
