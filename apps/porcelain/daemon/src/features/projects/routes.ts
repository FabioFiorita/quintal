import { createRoute } from "@hono/zod-openapi";
import {
  createProjectSchema,
  nearbyRepositoriesSchema,
  projectSchema,
  projectsSchema,
  updateProjectSchema,
} from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, daemonRoutes, errors, projectParams } from "../../routes.ts";
import { nearbyRepositories } from "./nearby.ts";
import { createProject, updateProject } from "./projects.ts";

const list = createRoute({
  method: "get",
  path: "/projects",
  responses: { ...answer("Every project on this machine", projectsSchema), ...errors(401) },
});

const nearby = createRoute({
  method: "get",
  path: "/repositories",
  responses: {
    ...answer(
      "Repositories in the home folder that aren't projects yet, last used first",
      nearbyRepositoriesSchema,
    ),
    ...errors(401),
  },
});

const create = createRoute({
  method: "post",
  path: "/projects",
  request: { body: jsonBody(createProjectSchema) },
  responses: { ...answer("The project", projectSchema), ...errors(400, 401, 409) },
});

const update = createRoute({
  method: "patch",
  path: "/projects/{projectId}",
  description:
    "Going back to local_only first deletes the project's topics from the cloud. When that fails the project stays synced, so asking again retries it.",
  request: { params: projectParams, body: jsonBody(updateProjectSchema) },
  responses: { ...answer("The project", projectSchema), ...errors(400, 401, 404, 409, 503) },
});

export const projectRoutes = daemonRoutes()
  .openapi(list, (context) => context.json({ projects: context.env.store.projects() }, 200))
  .openapi(nearby, async (context) =>
    context.json({ repositories: await nearbyRepositories(context.env) }, 200),
  )
  .openapi(create, async (context) =>
    context.json(await createProject(context.env, context.req.valid("json")), 200),
  )
  .openapi(update, async (context) => {
    const { projectId } = context.req.valid("param");
    return context.json(
      await updateProject(context.env, projectId, context.req.valid("json")),
      200,
    );
  });
