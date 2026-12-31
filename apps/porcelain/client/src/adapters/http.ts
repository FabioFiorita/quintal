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
} from "@porcelain/contracts";
import type { PorcelainDaemon } from "@porcelain/daemon";
import type { PorcelainApp } from "@porcelain/server";
import { responseReader } from "@quintal/api/client";
import { accountFetch, httpAccount, type AccountFetchOptions } from "@quintal/auth/client";
import { hc } from "hono/client";
import { z } from "zod";
import type { PorcelainClient } from "../client.ts";
import { porcelain } from "../product.ts";

const { read, empty } = responseReader({
  errorSchema: z.union([daemonErrorSchema, cloudErrorSchema]),
  ...porcelain.failures,
});

export function createPorcelainClient(
  baseUrl: string,
  options: AccountFetchOptions = {},
): PorcelainClient {
  const send = accountFetch(options);
  const cloud = hc<PorcelainApp>(baseUrl, { fetch: send }).api;
  const computer = cloud.computers[":computerId"];
  const link = cloud.links[":code"];
  const review = cloud.topics[":topicId"];
  const { api } = hc<PorcelainDaemon>(baseUrl, { fetch: send });
  const project = api.projects[":projectId"];
  const { samples } = project;
  const topic = api.topics[":topicId"];
  const claim = topic.claims[":claimId"];
  const comment = topic.comments[":commentId"];
  const at = (topicId: string) => ({ param: { topicId } });

  return {
    ...httpAccount({
      baseUrl,
      fetch: send,
      session: options.session,
      product: porcelain.accountProduct,
    }),
    computers: async () => (await read(await cloud.computers.$get(), computersSchema)).computers,
    removeComputer: async (computerId) => empty(await computer.$delete({ param: { computerId } })),
    machine: async (computerId) =>
      read(await send(`${baseUrl}/api/computers/${computerId}/machine`), machineStatusSchema),
    linkRequest: async (code) => read(await link.$get({ param: { code } }), linkRequestSchema),
    approveLink: async (code) => empty(await link.approve.$post({ param: { code } })),
    settings: async () => read(await cloud.settings.$get(), reviewSettingsSchema),
    saveSettings: async (json) => read(await cloud.settings.$put({ json }), reviewSettingsSchema),
    registerPhone: async (json) => empty(await cloud.notifications.phone.$put({ json })),
    news: async (signal) =>
      read(await cloud.news.$get(undefined, { init: { signal } }), newsSchema),
    projects: async () => (await read(await cloud.projects.$get(), projectsSchema)).projects,
    setAsks: async (projectId, asks) =>
      read(await project.$put({ param: { projectId }, json: { asks } }), projectSchema),
    unreviewed: async (projectId) =>
      read(await project.unreviewed.$get({ param: { projectId } }), unreviewedSchema),
    askForReview: async (projectId, json) =>
      read(await project.ask.$post({ param: { projectId }, json }), deliverySchema),
    samples: async (projectId) =>
      read(await samples.$get({ param: { projectId } }), samplesOfProjectSchema),
    lookAt: async (projectId, area) =>
      read(await samples.$post({ param: { projectId }, json: { area } }), lookedSchema),
    sampledFile: async (projectId, area, path) =>
      read(await samples.file.$get({ param: { projectId }, query: { area, path } }), fileSchema),
    topics: async () => (await read(await cloud.topics.$get(), topicsSchema)).topics,
    topic: async (topicId) => read(await review.$get(at(topicId)), topicDetailSchema),
    media: async (topicId) => {
      const ticket = await read(await review["media-ticket"].$post(at(topicId)), mediaTicketSchema);
      return `${baseUrl}${ticket.path}`;
    },
    recheck: async (topicId, claimIds) =>
      (
        await read(
          await topic.claims.recheck.$post({ ...at(topicId), json: { claimIds } }),
          claimChecksSchema,
        )
      ).results,
    decide: async (topicId, claimId, json) =>
      read(await claim.decision.$put({ param: { topicId, claimId }, json }), claimSchema),
    undecide: async (topicId, claimId) =>
      read(await claim.decision.$delete({ param: { topicId, claimId } }), claimSchema),
    addComment: async (topicId, json) =>
      read(await topic.comments.$post({ ...at(topicId), json }), commentSchema),
    changeComment: async (topicId, commentId, json) =>
      read(await comment.$patch({ param: { topicId, commentId }, json }), commentSchema),
    send: async (topicId, json) =>
      read(await topic.send.$post({ ...at(topicId), json }), deliverySchema),
    approve: async (topicId, json) =>
      read(await topic.approval.$put({ ...at(topicId), json }), commentSchema),
    deliveries: async (topicId) =>
      (await read(await topic.deliveries.$get(at(topicId)), deliveriesSchema)).deliveries,
    changes: async (topicId, scope) =>
      read(await topic.changes.$get({ ...at(topicId), query: { scope } }), changesSchema),
    reviewFiles: async (topicId, json) =>
      empty(await topic.changes.reviewed.$put({ ...at(topicId), json })),
    lookAgain: async (topicId) => empty(await topic.changes.read.$post(at(topicId))),
    askAgain: async (topicId) => read(await topic.ask.$post(at(topicId)), deliverySchema),
    changeSamples: async (topicId) =>
      read(await topic.samples.$get(at(topicId)), samplesOfChangeSchema),
    lookAtChange: async (topicId) => read(await topic.samples.$post(at(topicId)), lookedSchema),
    fileDiff: async (topicId, { scope, path, comment }, signal) =>
      read(
        await topic.changes.file.$get(
          { ...at(topicId), query: { scope, path, comment } },
          { init: signal ? { signal } : {} },
        ),
        fileDiffSchema,
      ),
    tree: async (topicId) => read(await topic.tree.$get(at(topicId)), treeSchema),
    file: async (topicId, path) =>
      read(await topic.file.$get({ ...at(topicId), query: { path } }), fileSchema),
    commitDetail: async (topicId, sha) =>
      read(await topic.commits[":sha"].$get({ param: { topicId, sha } }), commitDetailSchema),
    canPull: async (topicId) =>
      (await read(await topic.pull.$get(at(topicId)), pullSchema)).waiting,
    pull: async (topicId) => {
      await read(await topic.pull.$post(at(topicId)), gitActionSchema);
    },
    label: async (topicId, labels) =>
      read(await topic.labels.$put({ ...at(topicId), json: { labels } }), topicSchema),
    archive: async (topicId, archived) =>
      read(await topic.archive.$put({ ...at(topicId), json: { archived } }), topicSchema),
    remove: async (topicId) => empty(await topic.$delete(at(topicId))),
  };
}
