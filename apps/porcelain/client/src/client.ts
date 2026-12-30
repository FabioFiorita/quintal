import {
  changesSchema,
  claimChecksSchema,
  claimSchema,
  commentSchema,
  commitDetailSchema,
  daemonErrorSchema,
  deliveriesSchema,
  deliverySchema,
  fileDiffSchema,
  fileSchema,
  gitActionSchema,
  groupingSchema,
  lookedSchema,
  machineStatusSchema,
  mediaTicketSchema,
  projectsSchema,
  pullSchema,
  samplesOfChangeSchema,
  samplesOfProjectSchema,
  topicDetailSchema,
  topicSchema,
  topicsSchema,
  treeSchema,
  type AddComment,
  type Approve,
  type ChangeComment,
  type ChangeScope,
  type Decide,
  type LiveEvent,
  type ReviewFiles,
  type SendToAgent,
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
  const samples = api.projects[":projectId"].samples;
  const topic = api.topics[":topicId"];
  const claim = topic.claims[":claimId"];
  const comment = topic.comments[":commentId"];
  const at = (topicId: string) => ({ param: { topicId } });

  return {
    openSession: async (given: string) =>
      empty(await api.session.$post(undefined, { headers: { authorization: `Bearer ${given}` } })),
    enter: async (code: string) =>
      empty(
        await (fetch ?? globalThis.fetch)(`${address}/api/visit`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ code }),
        }),
      ),
    closeSession: async () => empty(await api.session.$delete()),
    machine: async () => read(await api.machine.$get(), machineStatusSchema),
    projects: async () => read(await api.projects.$get(), projectsSchema),
    samples: async (projectId: string) =>
      read(await samples.$get({ param: { projectId } }), samplesOfProjectSchema),
    lookAt: async (projectId: string, area: string) =>
      read(await samples.$post({ param: { projectId }, json: { area } }), lookedSchema),
    sampledFile: async (projectId: string, area: string, path: string) =>
      read(await samples.file.$get({ param: { projectId }, query: { area, path } }), fileSchema),
    topics: async () => read(await api.topics.$get(), topicsSchema),
    topic: async (topicId: string) => read(await topic.$get(at(topicId)), topicDetailSchema),
    media: async (topicId: string) => {
      const ticket = await read(await topic["media-ticket"].$post(at(topicId)), mediaTicketSchema);
      return `${address}${ticket.path}`;
    },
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
    send: async (topicId: string, json: SendToAgent) =>
      read(await topic.send.$post({ ...at(topicId), json }), deliverySchema),
    approve: async (topicId: string, json: Approve) =>
      read(await topic.approval.$put({ ...at(topicId), json }), commentSchema),
    deliveries: async (topicId: string) =>
      read(await topic.deliveries.$get(at(topicId)), deliveriesSchema),
    changes: async (topicId: string, scope: ChangeScope) =>
      read(await topic.changes.$get({ ...at(topicId), query: { scope } }), changesSchema),
    reviewFiles: async (topicId: string, json: ReviewFiles) =>
      empty(await topic.changes.reviewed.$put({ ...at(topicId), json })),
    groupChanges: async (topicId: string, again: boolean) =>
      read(await topic.changes.groups.$post({ ...at(topicId), json: { again } }), groupingSchema),
    changeSamples: async (topicId: string) =>
      read(await topic.samples.$get(at(topicId)), samplesOfChangeSchema),
    lookAtChange: async (topicId: string) =>
      read(await topic.samples.$post(at(topicId)), lookedSchema),
    fileDiff: async (
      topicId: string,
      { scope, path, comment }: { scope: ChangeScope; path: string; comment?: string | undefined },
      signal?: AbortSignal,
    ) =>
      read(
        await topic.changes.file.$get(
          { ...at(topicId), query: { scope, path, comment } },
          { init: signal ? { signal } : {} },
        ),
        fileDiffSchema,
      ),
    tree: async (topicId: string) => read(await topic.tree.$get(at(topicId)), treeSchema),
    file: async (topicId: string, path: string) =>
      read(await topic.file.$get({ ...at(topicId), query: { path } }), fileSchema),
    commitDetail: async (topicId: string, sha: string) =>
      read(await topic.commits[":sha"].$get({ param: { topicId, sha } }), commitDetailSchema),
    canPull: async (topicId: string) => read(await topic.pull.$get(at(topicId)), pullSchema),
    pull: async (topicId: string) => read(await topic.pull.$post(at(topicId)), gitActionSchema),
    label: async (topicId: string, labels: string[]) =>
      read(await topic.labels.$put({ ...at(topicId), json: { labels } }), topicSchema),
    archive: async (topicId: string, archived: boolean) =>
      read(await topic.archive.$put({ ...at(topicId), json: { archived } }), topicSchema),
    follow: async (
      signal: AbortSignal,
      onEvent: (event: LiveEvent) => void,
      openTopic?: string,
    ) => {
      const query = openTopic === undefined ? {} : { topic: openTopic };
      const response = await api.events.$get({ query }, { init: { signal } });
      if (!response.ok) return empty(response);
      return readEvents(response, onEvent);
    },
  };
}
