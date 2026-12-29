import { createRoute } from "@hono/zod-openapi";
import {
  addCommentSchema,
  askReviewerSchema,
  changeCommentSchema,
  commentSchema,
  replyToCommentSchema,
} from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, commentParams, daemonRoutes, errors, topicParams } from "../../routes.ts";
import {
  addComment,
  askReviewer,
  changeComment,
  removeComment,
  replyToComment,
  withdrawQuestion,
} from "./comments.ts";

const commentPath = "/topics/{topicId}/comments/{commentId}";

const add = createRoute({
  method: "post",
  path: "/topics/{topicId}/comments",
  description:
    "Keeps the person's comment until they press Send. Quoted lines that are no longer there are refused as file_changed.",
  request: { params: topicParams, body: jsonBody(addCommentSchema) },
  responses: { ...answer("The comment", commentSchema), ...errors(400, 401, 403, 404, 409, 413) },
});

const change = createRoute({
  method: "patch",
  path: commentPath,
  description:
    "What the person does to a comment: edit it, follow up, see its answer, settle it or open it again.",
  request: { params: commentParams, body: jsonBody(changeCommentSchema) },
  responses: { ...answer("The comment", commentSchema), ...errors(400, 401, 404) },
});

const reply = createRoute({
  method: "post",
  path: `${commentPath}/reply`,
  description: "The agent's answer, or its word that the comment is done.",
  request: { params: commentParams, body: jsonBody(replyToCommentSchema) },
  responses: { ...answer("The comment", commentSchema), ...errors(400, 401, 404) },
});

const remove = createRoute({
  method: "delete",
  path: commentPath,
  request: { params: commentParams },
  responses: { 204: { description: "Removed" }, ...errors(400, 401, 404) },
});

const ask = createRoute({
  method: "post",
  path: "/topics/{topicId}/questions",
  description: "The agent asks the person something about the change, with answers to press.",
  request: { params: topicParams, body: jsonBody(askReviewerSchema) },
  responses: { ...answer("The question", commentSchema), ...errors(400, 401, 404) },
});

const withdraw = createRoute({
  method: "delete",
  path: "/topics/{topicId}/questions/{commentId}",
  description: "Takes back a question that nobody has answered.",
  request: { params: commentParams },
  responses: { 204: { description: "Withdrawn" }, ...errors(400, 401, 404) },
});

export const commentRoutes = daemonRoutes()
  .openapi(ask, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await askReviewer(context.env, topicId, context.req.valid("json")), 200);
  })
  .openapi(withdraw, (context) => {
    const { topicId, commentId } = context.req.valid("param");
    withdrawQuestion(context.env, topicId, commentId);
    return context.body(null, 204);
  })
  .openapi(add, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await addComment(context.env, topicId, context.req.valid("json")), 200);
  })
  .openapi(change, async (context) => {
    const { topicId, commentId } = context.req.valid("param");
    const changes = context.req.valid("json");
    return context.json(await changeComment(context.env, topicId, commentId, changes), 200);
  })
  .openapi(reply, (context) => {
    const { topicId, commentId } = context.req.valid("param");
    const answered = context.req.valid("json");
    return context.json(replyToComment(context.env, topicId, commentId, answered), 200);
  })
  .openapi(remove, (context) => {
    const { topicId, commentId } = context.req.valid("param");
    removeComment(context.env, topicId, commentId);
    return context.body(null, 204);
  });
