import { createRoute } from "@hono/zod-openapi";
import { computersSchema } from "@porcelain/contracts";
import { errors, personRoutes } from "../../access/routes/shared.ts";

const list = createRoute({
  method: "get",
  path: "/computers",
  responses: {
    200: {
      description: "The account's computers, and which are online",
      content: { "application/json": { schema: computersSchema } },
    },
    ...errors(401, 503),
  },
});

export const listComputersRoute = personRoutes().openapi(list, async (context) =>
  context.json(
    { computers: await context.env.computers.list(context.var.accountId, context.env.now()) },
    200,
  ),
);
