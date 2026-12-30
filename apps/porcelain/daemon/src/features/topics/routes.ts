import { createRoute, z } from "@hono/zod-openapi";
import {
  archiveTopicSchema,
  explainerKinds,
  explainerSummarySchema,
  labelTopicSchema,
  mediaTicketSchema,
  saveExplainerSchema,
  saveTopicSchema,
  topicDetailSchema,
  topicSchema,
  topicsSchema,
} from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { later, mediaPurpose, signPass } from "../../access/secrets.ts";
import { answer, daemonRoutes, errors, topicParams } from "../../routes.ts";
import { groupInBackground } from "../repository/related.ts";
import { setArchived } from "./archive.ts";
import { saveExplainer } from "./explainer.ts";
import { setLabels } from "./labels.ts";
import { refreshInBackground } from "./pull-request.ts";
import { listedTopics, saveTopic, topicDetail } from "./topics.ts";

const list = createRoute({
  method: "get",
  path: "/topics",
  responses: { ...answer("Every topic, newest first", topicsSchema), ...errors(401) },
});

const save = createRoute({
  method: "post",
  path: "/topics",
  description:
    "Creates the topic, or updates the project's topic with the same slug. What is left out stays as it was.",
  request: { body: jsonBody(saveTopicSchema) },
  responses: { ...answer("The topic", topicSchema), ...errors(400, 401, 404, 409) },
});

const read = createRoute({
  method: "get",
  path: "/topics/{topicId}",
  request: { params: topicParams },
  responses: {
    ...answer("The topic with its claims and evidence", topicDetailSchema),
    ...errors(400, 401, 404),
  },
});

const setExplainer = createRoute({
  method: "put",
  path: "/topics/{topicId}/explainer/{kind}",
  request: {
    params: topicParams.extend({ kind: z.enum(explainerKinds) }),
    body: jsonBody(saveExplainerSchema),
  },
  responses: { ...answer("The page", explainerSummarySchema), ...errors(400, 401, 403, 404) },
});

const archive = createRoute({
  method: "put",
  path: "/topics/{topicId}/archive",
  description:
    "Takes the review out of the list, or brings it back. Nothing in it changes. New commits and an agent's answer bring it back too.",
  request: { params: topicParams, body: jsonBody(archiveTopicSchema) },
  responses: { ...answer("The topic", topicSchema), ...errors(400, 401, 404) },
});

const label = createRoute({
  method: "put",
  path: "/topics/{topicId}/labels",
  description: "Replaces the review's labels. One that another review has keeps its spelling.",
  request: { params: topicParams, body: jsonBody(labelTopicSchema) },
  responses: { ...answer("The topic", topicSchema), ...errors(400, 401, 404) },
});

const ticketHours = 12;

const mediaTicket = createRoute({
  method: "post",
  path: "/topics/{topicId}/media-ticket",
  description:
    "Lets a player or a sandboxed frame, which send no token, read this one topic's media for a while.",
  request: { params: topicParams },
  responses: { ...answer("Where the media is", mediaTicketSchema), ...errors(400, 401, 404) },
});

export const topicRoutes = daemonRoutes()
  .openapi(list, (context) => context.json({ topics: listedTopics(context.env) }, 200))
  .openapi(save, async (context) => {
    const sent = context.req.valid("json");
    const before = context.env.store.topicWithSlug(sent.projectId, sent.slug);
    const topic = await saveTopic(context.env, sent);
    refreshInBackground(context.env, topic.id);
    if (before?.draft && !topic.draft) groupInBackground(context.env, topic.id);
    return context.json(topic, 200);
  })
  .openapi(read, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await topicDetail(context.env, topicId), 200);
  })
  .openapi(setExplainer, async (context) => {
    const { topicId, kind } = context.req.valid("param");
    const saved = await saveExplainer(context.env, topicId, kind, context.req.valid("json"));
    return context.json(explainerSummarySchema.parse(saved), 200);
  })
  .openapi(archive, (context) => {
    const { topicId } = context.req.valid("param");
    const { archived } = context.req.valid("json");
    return context.json(setArchived(context.env, topicId, archived), 200);
  })
  .openapi(label, (context) => {
    const { topicId } = context.req.valid("param");
    const { labels } = context.req.valid("json");
    return context.json(setLabels(context.env, topicId, labels), 200);
  })
  .openapi(mediaTicket, (context) => {
    const { topicId } = context.req.valid("param");
    const { store, token, now } = context.env;
    store.topic(topicId);
    const expiresAt = later(now(), ticketHours);
    const ticket = signPass(token, mediaPurpose(topicId), expiresAt);
    return context.json({ path: `/api/tickets/${ticket}/topics/${topicId}`, expiresAt }, 200);
  });
