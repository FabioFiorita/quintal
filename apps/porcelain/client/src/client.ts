import {
  changesSchema,
  claimChecksSchema,
  claimSchema,
  cloudErrorSchema,
  commentSchema,
  commitDetailSchema,
  computersSchema,
  daemonErrorSchema,
  deliveriesSchema,
  deliverySchema,
  fileDiffSchema,
  fileSchema,
  gitActionSchema,
  linkRequestSchema,
  lookedSchema,
  machineStatusSchema,
  mediaTicketSchema,
  newsSchema,
  projectSchema,
  projectsSchema,
  pullSchema,
  reviewSettingsSchema,
  samplesOfChangeSchema,
  samplesOfProjectSchema,
  topicDetailSchema,
  topicSchema,
  topicsSchema,
  treeSchema,
  unreviewedSchema,
  type AddComment,
  type Approve,
  type AskForReview,
  type ChangeComment,
  type ChangeScope,
  type Decide,
  type ReviewFiles,
  type ReviewSettings,
  type SendToAgent,
} from "@porcelain/contracts";
import type { PorcelainDaemon } from "@porcelain/daemon";
import type { PorcelainApp } from "@porcelain/server";
import { responseReader } from "@quintal/api/client";
import { httpAccount, type AccountClient, type AccountFetchOptions } from "@quintal/auth/client";
import { hc } from "hono/client";
import { z } from "zod";
import { ApiError, ContractError } from "./product.ts";

const failures = {
  refused: (status: number, body: ConstructorParameters<typeof ApiError>[1]) =>
    new ApiError(status, body),
  malformed: (status: number, cause: unknown) => new ContractError(status, cause),
};

const { read, empty } = responseReader({
  errorSchema: z.union([daemonErrorSchema, cloudErrorSchema]),
  ...failures,
});

export type PorcelainClient = ReturnType<typeof createPorcelainClient>;

export function createPorcelainClient(
  address: string,
  {
    fetch: send = (input, init) => fetch(input, init),
    ...kept
  }: Pick<AccountFetchOptions, "fetch" | "session"> = {},
) {
  const account: AccountClient = httpAccount({
    baseUrl: address,
    fetch: send,
    ...kept,
    product: {
      name: "Porcelain",
      failures,
      resetPasswordPath: "/reset-password",
      afterVerificationPath: "/",
    },
  });
  const cloud = hc<PorcelainApp>(address, { fetch: send }).api;
  const computer = cloud.computers[":computerId"];
  const link = cloud.links[":code"];
  const review = cloud.topics[":topicId"];
  const { api } = hc<PorcelainDaemon>(address, { fetch: send });
  const project = api.projects[":projectId"];
  const { samples } = project;
  const topic = api.topics[":topicId"];
  const claim = topic.claims[":claimId"];
  const comment = topic.comments[":commentId"];
  const at = (topicId: string) => ({ param: { topicId } });

  return {
    ...account,
    computers: async () => (await read(await cloud.computers.$get(), computersSchema)).computers,
    removeComputer: async (computerId: string) =>
      empty(await computer.$delete({ param: { computerId } })),
    machine: async (computerId: string) =>
      read(await send(`${address}/api/computers/${computerId}/machine`), machineStatusSchema),
    linkRequest: async (code: string) =>
      read(await link.$get({ param: { code } }), linkRequestSchema),
    approveLink: async (code: string) => empty(await link.approve.$post({ param: { code } })),
    settings: async () => read(await cloud.settings.$get(), reviewSettingsSchema),
    saveSettings: async (json: ReviewSettings) =>
      read(await cloud.settings.$put({ json }), reviewSettingsSchema),
    news: async (signal: AbortSignal) =>
      read(await cloud.news.$get(undefined, { init: { signal } }), newsSchema),
    projects: async () => read(await cloud.projects.$get(), projectsSchema),
    setAsks: async (projectId: string, asks: boolean) =>
      read(await project.$put({ param: { projectId }, json: { asks } }), projectSchema),
    unreviewed: async (projectId: string) =>
      read(await project.unreviewed.$get({ param: { projectId } }), unreviewedSchema),
    askForReview: async (projectId: string, json: AskForReview) =>
      read(await project.ask.$post({ param: { projectId }, json }), deliverySchema),
    samples: async (projectId: string) =>
      read(await samples.$get({ param: { projectId } }), samplesOfProjectSchema),
    lookAt: async (projectId: string, area: string) =>
      read(await samples.$post({ param: { projectId }, json: { area } }), lookedSchema),
    sampledFile: async (projectId: string, area: string, path: string) =>
      read(await samples.file.$get({ param: { projectId }, query: { area, path } }), fileSchema),
    topics: async () => read(await cloud.topics.$get(), topicsSchema),
    topic: async (topicId: string) => read(await review.$get(at(topicId)), topicDetailSchema),
    media: async (topicId: string) => {
      const ticket = await read(await review["media-ticket"].$post(at(topicId)), mediaTicketSchema);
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
    lookAgain: async (topicId: string) => empty(await topic.changes.read.$post(at(topicId))),
    askAgain: async (topicId: string) => read(await topic.ask.$post(at(topicId)), deliverySchema),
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
    remove: async (topicId: string) => empty(await topic.$delete(at(topicId))),
  };
}
