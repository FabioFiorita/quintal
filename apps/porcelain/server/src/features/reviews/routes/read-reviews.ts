import { createRoute, z } from "@hono/zod-openapi";
import { mediaTicketSchema, newsSchema, projectsSchema, topicsSchema } from "@porcelain/contracts";
import { CloudError } from "../../../errors.ts";
import { errors, personRoutes, type CloudDependencies } from "../../../http/routes.ts";
import { askComputer } from "../ask-computer.ts";

const projects = createRoute({
  method: "get",
  path: "/projects",
  responses: {
    200: {
      description: "Every project on the computers that are on, by name",
      content: { "application/json": { schema: projectsSchema } },
    },
    ...errors(401, 503),
  },
});

const topics = createRoute({
  method: "get",
  path: "/topics",
  responses: {
    200: {
      description: "Every review on the computers that are on, newest first",
      content: { "application/json": { schema: topicsSchema } },
    },
    ...errors(401, 503),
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
  request: { params: z.object({ topicId: z.uuid() }) },
  responses: {
    200: {
      description: "Where the files are",
      content: { "application/json": { schema: mediaTicketSchema } },
    },
    ...errors(400, 401, 404, 429),
  },
});

async function askAll<Schema extends z.ZodType>(
  env: CloudDependencies,
  accountId: string,
  path: string,
  schema: Schema,
) {
  const computers = await env.computers.linked(accountId);
  const answers = await Promise.allSettled(
    computers.map(async (computer) => schema.parse((await askComputer(env, computer, path)).body)),
  );
  const given = answers.flatMap((one) => (one.status === "fulfilled" ? [one.value] : []));
  if (computers.length > 0 && given.length === 0) throw new CloudError("computer_off");
  return given;
}

export const readReviewsRoutes = personRoutes()
  .openapi(projects, async ({ env, var: known, json }) => {
    const all = await askAll(env, known.accountId, "/projects", projectsSchema);
    const byName = all
      .flatMap((one) => one.projects)
      .sort((one, other) => one.name.localeCompare(other.name));
    return json({ projects: byName }, 200);
  })
  .openapi(topics, async ({ env, var: known, json }) => {
    const all = await askAll(env, known.accountId, "/topics", topicsSchema);
    const newestFirst = all
      .flatMap((one) => one.topics)
      .sort((one, other) => other.createdAt.localeCompare(one.createdAt));
    return json({ topics: newestFirst }, 200);
  })
  .openapi(news, async ({ env, var: known, json }) =>
    json(await env.computers.news(known.accountId), 200),
  )
  .openapi(ticket, async ({ env, var: known, req, json }) => {
    const { topicId } = req.valid("param");
    const { accountId, sessionId } = known;
    await env.computers.holding(accountId, { topicId });
    const { ticket, expiresAt } = await env.keys.ticket({ topicId, sessionId }, env.now());
    return json({ path: `/api/shown/${ticket}/topics/${topicId}`, expiresAt }, 200);
  });
