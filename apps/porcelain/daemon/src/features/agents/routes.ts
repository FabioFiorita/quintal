import { createRoute } from "@hono/zod-openapi";
import {
  approveSchema,
  commentSchema,
  deliveriesSchema,
  deliverySchema,
  reviewTextSchema,
  sendToAgentSchema,
} from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { answer, daemonRoutes, errors, topicParams } from "../../routes.ts";
import { approveChange } from "./approve.ts";
import { checkReview, deliveriesOf, sendToAgent } from "./send.ts";

const send = createRoute({
  method: "post",
  path: "/topics/{topicId}/send",
  description:
    "Saves the decisions and comments as a message, without approvals of an earlier version, then hands it to the topic's agent. The text always comes back, so a person can paste it when no agent took it.",
  request: { params: topicParams, body: jsonBody(sendToAgentSchema) },
  responses: {
    ...answer("The message and whether the agent took it", deliverySchema),
    ...errors(400, 401, 404, 409),
  },
});

const approve = createRoute({
  method: "put",
  path: "/topics/{topicId}/approval",
  description:
    "The person's yes to the whole change. It goes to the topic's agent with every decision and comment that isn't sent yet, and once for each commit: asking again only sends one that didn't arrive.",
  request: { params: topicParams, body: jsonBody(approveSchema) },
  responses: {
    ...answer(
      "The approval, as a comment on the whole change. Its first message has receivedAt once the agent got it.",
      commentSchema,
    ),
    ...errors(400, 401, 404, 409),
  },
});

const check = createRoute({
  method: "post",
  path: "/topics/{topicId}/check",
  description:
    "For an agent nobody can wake: gives it what the person sent and hasn't been answered, and marks it as received.",
  request: { params: topicParams },
  responses: { ...answer("The message", reviewTextSchema), ...errors(400, 401, 404, 409) },
});

const deliveries = createRoute({
  method: "get",
  path: "/topics/{topicId}/deliveries",
  request: { params: topicParams },
  responses: {
    ...answer("Every message sent about the topic, newest first", deliveriesSchema),
    ...errors(400, 401, 404),
  },
});

export const agentRoutes = daemonRoutes()
  .openapi(send, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await sendToAgent(context.env, topicId, context.req.valid("json")), 200);
  })
  .openapi(approve, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json(await approveChange(context.env, topicId, context.req.valid("json")), 200);
  })
  .openapi(check, async (context) => {
    const { topicId } = context.req.valid("param");
    return context.json({ text: await checkReview(context.env, topicId) }, 200);
  })
  .openapi(deliveries, (context) => {
    const { topicId } = context.req.valid("param");
    return context.json({ deliveries: deliveriesOf(context.env, topicId) }, 200);
  });
