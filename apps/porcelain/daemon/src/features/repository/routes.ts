import { createRoute, z } from "@hono/zod-openapi";
import {
  changeScopeSchema,
  changesSchema,
  commitDetailSchema,
  commitShaSchema,
  fileDiffSchema,
  fileSchema,
  gitActionSchema,
  groupingSchema,
  keySchema,
  pullSchema,
  repoFileSchema,
  reviewFilesSchema,
  setChangeGroupsSchema,
  treeSchema,
} from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { requireOwnBranch } from "../../git/workspace.ts";
import { lookInBackground } from "../../actions/look.ts";
import { answer, daemonRoutes, errors, topicParams } from "../../routes.ts";
import {
  changesOf,
  commitOfTopic,
  fileDiffOf,
  fileOf,
  pullOf,
  pullTopic,
  reviewFiles,
  treeOf,
} from "./repository.ts";
import { setGroups } from "./related.ts";

const reading = errors(400, 401, 404, 409);
const readingFile = errors(400, 401, 403, 404, 409, 413);

const changes = createRoute({
  method: "get",
  path: "/topics/{topicId}/changes",
  request: { params: topicParams, query: z.object({ scope: changeScopeSchema }) },
  responses: {
    ...answer("The changed files, in the steps of the review", changesSchema),
    ...reading,
  },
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
    "Replaces the steps of the review, in the order given. Git decides which files exist: one it doesn't list is ignored, and one no group names is still shown.",
  request: { params: topicParams, body: jsonBody(setChangeGroupsSchema) },
  responses: { ...answer("What each step holds", groupingSchema), ...reading },
});

const look = createRoute({
  method: "post",
  path: "/topics/{topicId}/changes/read",
  description:
    "Asks a fresh agent that can only read to look for surprises in the latest commits, unless one did. The change says when it is done.",
  request: { params: topicParams },
  responses: { 204: { description: "It started" }, ...errors(400, 401, 404, 409) },
});

const diff = createRoute({
  method: "get",
  path: "/topics/{topicId}/changes/file",
  description:
    "Also says what changed since the person marked the file, or since they wrote the comment that is named.",
  request: {
    params: topicParams,
    query: z.object({
      scope: changeScopeSchema,
      path: repoFileSchema,
      comment: keySchema.optional(),
    }),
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
  description: "A file that Git ignores isn't there.",
  request: { params: topicParams, query: z.object({ path: repoFileSchema }) },
  responses: { ...answer("The file as it is now", fileSchema), ...readingFile },
});

const commit = createRoute({
  method: "get",
  path: "/topics/{topicId}/commits/{sha}",
  request: { params: topicParams.extend({ sha: commitShaSchema }) },
  responses: { ...answer("The commit and its changes", commitDetailSchema), ...reading },
});

const pullable = createRoute({
  method: "get",
  path: "/topics/{topicId}/pull",
  description: "Asks origin without fetching. False when it can't be reached.",
  request: { params: topicParams },
  responses: { ...answer("Whether there is something to pull", pullSchema), ...reading },
});

const pull = createRoute({
  method: "post",
  path: "/topics/{topicId}/pull",
  description: "Fast-forwards only.",
  request: { params: topicParams },
  responses: { ...answer("The new head", gitActionSchema), ...reading },
});

export const repositoryRoutes = daemonRoutes()
  .openapi(changes, async (context) => {
    const { topicId } = context.req.valid("param");
    const { scope } = context.req.valid("query");
    return context.json(await changesOf(context.env, topicId, scope), 200);
  })
  .openapi(review, async (context) => {
    await reviewFiles(context.env, context.req.valid("param").topicId, context.req.valid("json"));
    return context.body(null, 204);
  })
  .openapi(setRelated, async (context) => {
    const { topicId } = context.req.valid("param");
    const grouping = await setGroups(context.env, topicId, context.req.valid("json"));
    lookInBackground(context.env, topicId);
    return context.json(grouping, 200);
  })
  .openapi(look, async (context) => {
    const { topicId } = context.req.valid("param");
    await requireOwnBranch(context.env.store.topic(topicId));
    lookInBackground(context.env, topicId);
    return context.body(null, 204);
  })
  .openapi(diff, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await fileDiffOf(context.env, topicId, context.req.valid("query")), 200);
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
  .openapi(commit, async (context) => {
    const { topicId, sha } = context.req.valid("param");
    return context.json(await commitOfTopic(context.env, topicId, sha), 200);
  })
  .openapi(pullable, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await pullOf(context.env, topicId), 200);
  })
  .openapi(pull, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await pullTopic(context.env, topicId), 200);
  });
