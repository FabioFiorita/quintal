import { createRoute } from "@hono/zod-openapi";
import { topicSchema } from "@porcelain/contracts";
import { answer, daemonRoutes, errors, topicParams } from "../../routes.ts";
import { syncTopic } from "./sync.ts";

const sync = createRoute({
  method: "post",
  path: "/topics/{topicId}/sync",
  description:
    "Copies the topic to the cloud, one copy or withdrawal per project at a time. A local_only project is always refused here.",
  request: { params: topicParams },
  responses: {
    ...answer("The topic as it was copied", topicSchema),
    ...errors(400, 401, 403, 404, 503),
  },
});

export const syncRoutes = daemonRoutes().openapi(sync, async (context) => {
  const { topicId } = context.req.valid("param");
  return context.json(await syncTopic(context.env, topicId), 200);
});
