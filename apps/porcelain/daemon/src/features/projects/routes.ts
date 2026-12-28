import { createRoute } from "@hono/zod-openapi";
import {
  createProjectSchema,
  projectSchema,
  projectsSchema,
  updateProjectSchema,
} from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, daemonRoutes, errors, projectParams } from "../../routes.ts";
import { projectAt, updateProject } from "./projects.ts";

const list = createRoute({
  method: "get",
  path: "/projects",
  responses: { ...answer("Every project on this machine", projectsSchema), ...errors(401) },
});

const create = createRoute({
  method: "post",
  path: "/projects",
  description:
    "Finds the repository's project, or makes one when nobody sent a review from it yet.",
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
  .openapi(create, async (context) =>
    context.json(await projectAt(context.env, context.req.valid("json")), 200),
  )
  .openapi(update, async (context) => {
    const { projectId } = context.req.valid("param");
    return context.json(
      await updateProject(context.env, projectId, context.req.valid("json")),
      200,
    );
  });
