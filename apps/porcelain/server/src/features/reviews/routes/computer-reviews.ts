import { createRoute, z } from "@hono/zod-openapi";
import {
  keepTopicSchema,
  keptReviewsSchema,
  projectSamplesSchema,
  projectSchema,
  topicPartsSchema,
} from "@porcelain/contracts";
import { jsonBody, requestTask } from "@quintal/api/server";
import { newlyWaits, tellPhones } from "../../../actions/tell-phones.ts";
import { computerRoutes, errors } from "../../../http/routes.ts";
import { ownerWith } from "./shared.ts";

const projectParams = z.object({ projectId: z.uuid() });
const topicParams = z.object({ topicId: z.uuid() });
const kept = { 204: { description: "Kept" } };

const load = createRoute({
  method: "get",
  path: "/computer/reviews",
  description: "Everything the computer keeps here, without the parts of each review.",
  responses: {
    200: {
      description: "Its projects, samples and reviews",
      content: { "application/json": { schema: keptReviewsSchema } },
    },
    ...errors(401),
  },
});

const loadParts = createRoute({
  method: "get",
  path: "/computer/topics/{topicId}/parts",
  request: { params: topicParams },
  responses: {
    200: {
      description: "Comments, evidence and the rest, in their order",
      content: { "application/json": { schema: topicPartsSchema } },
    },
    ...errors(400, 401, 404),
  },
});

const keepProject = createRoute({
  method: "put",
  path: "/computer/projects",
  request: { body: jsonBody(projectSchema) },
  responses: { ...kept, ...errors(400, 401, 404) },
});

const removeProject = createRoute({
  method: "delete",
  path: "/computer/projects/{projectId}",
  description: "Deletes the project with its samples and its reviews, pictures and videos.",
  request: { params: projectParams },
  responses: { 204: { description: "Gone" }, ...errors(400, 401, 404) },
});

const keepSamples = createRoute({
  method: "put",
  path: "/computer/projects/{projectId}/samples",
  request: { params: projectParams, body: jsonBody(projectSamplesSchema) },
  responses: { ...kept, ...errors(400, 401, 404) },
});

const keepTopic = createRoute({
  method: "put",
  path: "/computer/topics",
  description: "Writes the review and the parts that changed, all together or not at all.",
  request: { body: jsonBody(keepTopicSchema) },
  responses: { ...kept, ...errors(400, 401, 404) },
});

const removeTopic = createRoute({
  method: "delete",
  path: "/computer/topics/{topicId}",
  description: "Deletes the review with its pictures and videos.",
  request: { params: topicParams },
  responses: { 204: { description: "Gone" }, ...errors(400, 401, 404) },
});

export const computerReviewsRoutes = computerRoutes()
  .openapi(load, async ({ env, var: known, json }) => {
    const owner = await ownerWith(env.computers, known.secretHash);
    return json(await env.reviews.load(owner), 200);
  })
  .openapi(loadParts, async ({ env, var: known, req, json }) => {
    const owner = await ownerWith(env.computers, known.secretHash);
    return json({ parts: await env.reviews.parts(owner, req.valid("param").topicId) }, 200);
  })
  .openapi(keepProject, async ({ env, var: known, req, body }) => {
    const owner = await ownerWith(env.computers, known.secretHash);
    await env.reviews.keepProject(owner, req.valid("json"), env.now());
    return body(null, 204);
  })
  .openapi(removeProject, async ({ env, var: known, req, body }) => {
    const owner = await ownerWith(env.computers, known.secretHash);
    await env.reviews.removeOwnProject(owner, req.valid("param").projectId);
    return body(null, 204);
  })
  .openapi(keepSamples, async ({ env, var: known, req, body }) => {
    const owner = await ownerWith(env.computers, known.secretHash);
    const { projectId } = req.valid("param");
    await env.reviews.keepSamples(owner, projectId, req.valid("json"), env.now());
    return body(null, 204);
  })
  .openapi(keepTopic, async (context) => {
    const { env, var: known, req, body } = context;
    const owner = await ownerWith(env.computers, known.secretHash);
    const kept = req.valid("json");
    const before = await env.reviews.keepTopic(owner, kept);
    const kind = newlyWaits(before, { ...kept.topic, ...kept.listed });
    if (kind) {
      const news = { kind, topicId: kept.topic.id };
      env.waitUntil(
        tellPhones(env, owner.accountId, kept.topic.title, news, {
          where: "request",
          task: requestTask(context),
        }),
      );
    }
    return body(null, 204);
  })
  .openapi(removeTopic, async ({ env, var: known, req, body }) => {
    const owner = await ownerWith(env.computers, known.secretHash);
    await env.reviews.removeOwn(owner, req.valid("param").topicId);
    return body(null, 204);
  });
