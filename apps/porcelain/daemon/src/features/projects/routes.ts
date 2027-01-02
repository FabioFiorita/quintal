import { createRoute } from "@hono/zod-openapi";
import {
  changeProjectSchema,
  createProjectSchema,
  projectSchema,
  projectsSchema,
} from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { findPlacesIfWanted } from "../../actions/find-places.ts";
import { lookAtProjectChanges } from "../../actions/look.ts";
import { removeProject } from "../../actions/remove-project.ts";
import { answer, daemonRoutes, errors, projectParams } from "../../routes.ts";
import { changeProject, projectAt } from "./projects.ts";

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

const change = createRoute({
  method: "put",
  path: "/projects/{projectId}",
  description:
    "Says which agent and account read its code, and whether Porcelain asks for a review by itself. It then asks once for each pull request of the person that is opened from now on and is ready, and only in a thread that worked on it. The first choice of an agent starts the look at each review that waits for one. No other agent or account checks this project's code or looks through it.",
  request: { params: projectParams, body: jsonBody(changeProjectSchema) },
  responses: { ...answer("The project", projectSchema), ...errors(400, 401, 404) },
});

const remove = createRoute({
  method: "delete",
  path: "/projects/{projectId}",
  description:
    "Forgets the project, with its choices, patterns and reviews. The repository stays as it is, and adding it again starts an empty project.",
  request: { params: projectParams },
  responses: { 204: { description: "Gone" }, ...errors(400, 401, 404) },
});

export const projectRoutes = daemonRoutes()
  .openapi(list, (context) => context.json({ projects: context.env.store.projects() }, 200))
  .openapi(create, async (context) =>
    context.json(await projectAt(context.env, context.req.valid("json")), 200),
  )
  .openapi(change, async (context) => {
    const { projectId } = context.req.valid("param");
    const wanted = context.req.valid("json");
    const isFirstChoice = context.env.store.project(projectId).checker === null;
    const project = await changeProject(context.env, projectId, wanted);
    if (isFirstChoice && project.checker) lookAtProjectChanges(context.env, projectId);
    await findPlacesIfWanted(context.env, project);
    return context.json(project, 200);
  })
  .openapi(remove, async (context) => {
    await removeProject(context.env, context.req.valid("param").projectId);
    return context.body(null, 204);
  });
