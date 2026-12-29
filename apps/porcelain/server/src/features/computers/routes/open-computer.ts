import { createRoute, z } from "@hono/zod-openapi";
import { openedComputerSchema } from "@porcelain/contracts";
import { errors, personRoutes } from "../../access/routes/shared.ts";

const open = createRoute({
  method: "post",
  path: "/computers/{computerId}/visits",
  request: { params: z.object({ computerId: z.uuid() }) },
  responses: {
    200: {
      description: "Where this browser goes to enter",
      content: { "application/json": { schema: openedComputerSchema } },
    },
    ...errors(400, 401, 404, 429),
  },
});

export const openComputerRoute = personRoutes().openapi(open, async (context) => {
  const { computers, visits, now } = context.env;
  const { accountId, sessionId } = context.var;
  const { id, host } = await computers.own(accountId, context.req.valid("param").computerId);
  const code = await visits.start(id, sessionId, now());
  return context.json({ address: `https://${host}/#code=${code}` }, 200);
});
