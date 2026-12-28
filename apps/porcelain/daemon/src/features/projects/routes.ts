import { createRoute } from "@hono/zod-openapi";
import { createProjectSchema, projectSchema, projectsSchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, daemonRoutes, errors } from "../../routes.ts";
import { projectAt } from "./projects.ts";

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

export const projectRoutes = daemonRoutes()
  .openapi(list, (context) => context.json({ projects: context.env.store.projects() }, 200))
  .openapi(create, async (context) =>
    context.json(await projectAt(context.env, context.req.valid("json")), 200),
  );
