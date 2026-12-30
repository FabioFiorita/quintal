import { createRoute, z } from "@hono/zod-openapi";
import {
  mediaTicketSchema,
  newsSchema,
  projectsSchema,
  topicDetailSchema,
  topicsSchema,
} from "@porcelain/contracts";
import { errors, personRoutes } from "../../access/routes/shared.ts";

const params = z.object({ topicId: z.uuid() });

const projects = createRoute({
  method: "get",
  path: "/projects",
  responses: {
    200: {
      description: "Every project of the account, by name",
      content: { "application/json": { schema: projectsSchema } },
    },
    ...errors(401),
  },
});

const topics = createRoute({
  method: "get",
  path: "/topics",
  responses: {
    200: {
      description: "Every review of the account, newest first",
      content: { "application/json": { schema: topicsSchema } },
    },
    ...errors(401),
  },
});

const topic = createRoute({
  method: "get",
  path: "/topics/{topicId}",
  request: { params },
  responses: {
    200: {
      description: "The review with its claims, proof and comments",
      content: { "application/json": { schema: topicDetailSchema } },
    },
    ...errors(400, 401, 404),
  },
});

const news = createRoute({
  method: "get",
  path: "/news",
  description: "The version of everything, to read again only what moved.",
  responses: {
    200: {
      description: "Versions",
      content: { "application/json": { schema: newsSchema } },
    },
    ...errors(401),
  },
});

const ticket = createRoute({
  method: "post",
  path: "/topics/{topicId}/media-ticket",
  description:
    "Lets a player or a sandboxed frame, which send no cookie, read this one review's files for a while. It ends with the session.",
  request: { params },
  responses: {
    200: {
      description: "Where the files are",
      content: { "application/json": { schema: mediaTicketSchema } },
    },
    ...errors(400, 401, 404, 429),
  },
});

export const readReviewsRoutes = personRoutes()
  .openapi(projects, async ({ env, var: known, json }) =>
    json({ projects: await env.reviews.projects(known.accountId) }, 200),
  )
  .openapi(topics, async ({ env, var: known, json }) =>
    json({ topics: await env.reviews.topics(known.accountId) }, 200),
  )
  .openapi(topic, async ({ env, var: known, req, json }) =>
    json(await env.reviews.topic(known.accountId, req.valid("param").topicId), 200),
  )
  .openapi(news, async ({ env, var: known, json }) =>
    json(await env.reviews.news(known.accountId), 200),
  )
  .openapi(ticket, async ({ env, var: known, req, json }) => {
    const { topicId } = req.valid("param");
    const { sessionId } = known;
    const now = env.now();
    await env.reviews.shownTo(sessionId, topicId, now);
    const { ticket, expiresAt } = await env.keys.ticket({ topicId, sessionId }, now);
    return json({ path: `/api/shown/${ticket}/topics/${topicId}`, expiresAt }, 200);
  });
