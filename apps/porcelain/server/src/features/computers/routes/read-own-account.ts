import { createRoute } from "@hono/zod-openapi";
import { computerAccountSchema } from "@porcelain/contracts";
import { computerRoutes, errors } from "../../access/routes/shared.ts";

const read = createRoute({
  method: "get",
  path: "/computer",
  description: "A linked computer asks whether it still is one.",
  responses: {
    200: {
      description: "Whose computer it is",
      content: { "application/json": { schema: computerAccountSchema } },
    },
    ...errors(401),
  },
});

export const readOwnAccountRoute = computerRoutes().openapi(read, async (context) => {
  const { email } = await context.env.computers.withSecret(context.var.secretHash);
  return context.json({ email }, 200);
});
