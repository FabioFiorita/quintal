import { liveEventSchema, protocolVersion, type LiveEvent } from "@porcelain/contracts";
import { createRoute, z } from "@hono/zod-openapi";
import { streamSSE } from "hono/streaming";
import { daemonRoutes, errors } from "../../routes.ts";

const events = createRoute({
  method: "get",
  path: "/events",
  description:
    "Opens with every topic's version, then says what changed as it happens. Reconnect after a drop and read again each topic whose version moved. topic is the review on the person's screen, which stays out of the archive meanwhile.",
  request: { query: z.object({ topic: z.uuid().optional().catch(undefined) }) },
  responses: {
    200: {
      description: "Server-sent events",
      content: { "text/event-stream": { schema: liveEventSchema } },
    },
    ...errors(401),
  },
});

export const liveRoutes = daemonRoutes().openapi(events, (context) => {
  const { store, events: hub } = context.env;
  const { topic: openTopic } = context.req.valid("query");
  context.header("cache-control", "no-store");
  return streamSSE(context, async (stream) => {
    const closed = Promise.withResolvers<void>();
    const send = (event: LiveEvent) => void stream.writeSSE({ data: JSON.stringify(event) });
    const unsubscribe = hub.subscribe(send, openTopic);
    stream.onAbort(() => {
      unsubscribe();
      closed.resolve();
    });
    send({
      type: "connected",
      protocolVersion,
      topics: store.topics().map(({ id, version, headSha }) => ({ topicId: id, version, headSha })),
    });
    await closed.promise;
  });
});
