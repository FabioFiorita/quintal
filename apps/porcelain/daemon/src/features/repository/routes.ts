import { createRoute, z } from "@hono/zod-openapi";
import {
  changeScopeSchema,
  changesSchema,
  commitChangesSchema,
  commitDetailSchema,
  commitLogSchema,
  commitShaSchema,
  discardedSchema,
  discardSchema,
  fileDiffSchema,
  fileSchema,
  gitActionSchema,
  groupChangesSchema,
  groupingSchema,
  repoFileSchema,
  reviewFilesSchema,
  setChangeGroupsSchema,
  treeSchema,
  writeFileSchema,
} from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, daemonRoutes, errors, topicParams } from "../../routes.ts";
import {
  changesOf,
  commitOfTopic,
  commitTopic,
  discardIn,
  editFile,
  fileDiffOf,
  fileOf,
  logOf,
  pullTopic,
  pushTopic,
  reviewFiles,
  treeOf,
} from "./repository.ts";
import { groupTopic, setGroups } from "./related.ts";

const reading = errors(400, 401, 404, 409);
const readingFile = errors(400, 401, 403, 404, 409, 413);

const changes = createRoute({
  method: "get",
  path: "/topics/{topicId}/changes",
  request: { params: topicParams, query: z.object({ scope: changeScopeSchema }) },
  responses: { ...answer("The changed files, grouped by claim", changesSchema), ...reading },
});

const review = createRoute({
  method: "put",
  path: "/topics/{topicId}/changes/reviewed",
  description:
    "Marks files as reviewed, or takes the mark back. A mark covers the change with that fingerprint, so a file that changes again waits for review.",
  request: { params: topicParams, body: jsonBody(reviewFilesSchema) },
  responses: { 204: { description: "Marked" }, ...errors(400, 401, 404) },
});

const setRelated = createRoute({
  method: "put",
  path: "/topics/{topicId}/changes/groups",
  description:
    "Replaces the groups that say what the change does. Git decides which files exist: one it doesn't list is ignored, and one no group names is still shown.",
  request: { params: topicParams, body: jsonBody(setChangeGroupsSchema) },
  responses: { ...answer("What each group holds", groupingSchema), ...reading },
});

const group = createRoute({
  method: "post",
  path: "/topics/{topicId}/changes/groups",
  description:
    "Asks a fresh agent that can only read to group the files by what the change does. Groups made for the same commits are kept.",
  request: { params: topicParams, body: jsonBody(groupChangesSchema) },
  responses: { ...answer("What each group holds", groupingSchema), ...reading },
});

const diff = createRoute({
  method: "get",
  path: "/topics/{topicId}/changes/file",
  request: {
    params: topicParams,
    query: z.object({ scope: changeScopeSchema, path: repoFileSchema }),
  },
  responses: {
    ...answer("One file's patch, with its text before and after", fileDiffSchema),
    ...readingFile,
  },
});

const tree = createRoute({
  method: "get",
  path: "/topics/{topicId}/tree",
  request: { params: topicParams },
  responses: { ...answer("Every file Git doesn't ignore", treeSchema), ...reading },
});

const file = createRoute({
  method: "get",
  path: "/topics/{topicId}/file",
  request: { params: topicParams, query: z.object({ path: repoFileSchema }) },
  responses: { ...answer("The file as it is now", fileSchema), ...readingFile },
});

const edit = createRoute({
  method: "put",
  path: "/topics/{topicId}/file",
  description: "Saves a small edit to a file that is already in the worktree.",
  request: { params: topicParams, body: jsonBody(writeFileSchema) },
  responses: { ...answer("The file as saved", fileSchema), ...readingFile },
});

const log = createRoute({
  method: "get",
  path: "/topics/{topicId}/log",
  request: {
    params: topicParams,
    query: z.object({
      limit: z.coerce.number().int().min(1).max(200).default(50),
      skip: z.coerce.number().int().min(0).default(0),
    }),
  },
  responses: { ...answer("Commits up to the topic's head", commitLogSchema), ...reading },
});

const commit = createRoute({
  method: "get",
  path: "/topics/{topicId}/commits/{sha}",
  request: { params: topicParams.extend({ sha: commitShaSchema }) },
  responses: { ...answer("The commit and its changes", commitDetailSchema), ...reading },
});

const pull = createRoute({
  method: "post",
  path: "/topics/{topicId}/pull",
  description: "Fast-forwards only.",
  request: { params: topicParams },
  responses: { ...answer("The new head", gitActionSchema), ...reading },
});

const commitChanges = createRoute({
  method: "post",
  path: "/topics/{topicId}/commit",
  request: { params: topicParams, body: jsonBody(commitChangesSchema) },
  responses: {
    ...answer("The new head", gitActionSchema),
    ...errors(400, 401, 403, 404, 409),
  },
});

const push = createRoute({
  method: "post",
  path: "/topics/{topicId}/push",
  description: "Pushes the branch to the same name on origin. Never forces.",
  request: { params: topicParams },
  responses: { ...answer("The head that was pushed", gitActionSchema), ...reading },
});

const discard = createRoute({
  method: "post",
  path: "/topics/{topicId}/discard",
  description:
    "Throws away what isn't committed in the named files. Git keeps a copy of each until it next cleans up.",
  request: { params: topicParams, body: jsonBody(discardSchema) },
  responses: {
    ...answer("What was thrown away", discardedSchema),
    ...errors(400, 401, 403, 404, 409),
  },
});

export const repositoryRoutes = daemonRoutes()
  .openapi(changes, async (context) => {
    const { topicId } = context.req.valid("param");
    const { scope } = context.req.valid("query");
    return context.json(await changesOf(context.env, topicId, scope), 200);
  })
  .openapi(review, (context) => {
    reviewFiles(context.env, context.req.valid("param").topicId, context.req.valid("json"));
    return context.body(null, 204);
  })
  .openapi(setRelated, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await setGroups(context.env, topicId, context.req.valid("json")), 200);
  })
  .openapi(group, async (context) => {
    const { topicId } = context.req.valid("param");
    const { again } = context.req.valid("json");
    return context.json(await groupTopic(context.env, topicId, again), 200);
  })
  .openapi(diff, async (context) => {
    const { topicId } = context.req.valid("param");
    const { scope, path } = context.req.valid("query");
    return context.json(await fileDiffOf(context.env, topicId, scope, path), 200);
  })
  .openapi(tree, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await treeOf(context.env, topicId), 200);
  })
  .openapi(file, async (context) => {
    const { topicId } = context.req.valid("param");
    const { path } = context.req.valid("query");
    return context.json(await fileOf(context.env, topicId, path), 200);
  })
  .openapi(edit, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await editFile(context.env, topicId, context.req.valid("json")), 200);
  })
  .openapi(log, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await logOf(context.env, topicId, context.req.valid("query")), 200);
  })
  .openapi(commit, async (context) => {
    const { topicId, sha } = context.req.valid("param");
    return context.json(await commitOfTopic(context.env, topicId, sha), 200);
  })
  .openapi(pull, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await pullTopic(context.env, topicId), 200);
  })
  .openapi(commitChanges, async (context) => {
    const { topicId } = context.req.valid("param");
    const { message, paths } = context.req.valid("json");
    return context.json(await commitTopic(context.env, topicId, message, paths), 200);
  })
  .openapi(push, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await pushTopic(context.env, topicId), 200);
  })
  .openapi(discard, async (context) => {
    const { topicId } = context.req.valid("param");
    const { paths } = context.req.valid("json");
    return context.json(await discardIn(context.env, topicId, paths), 200);
  });
