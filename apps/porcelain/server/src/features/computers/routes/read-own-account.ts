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
  const { computers, settings, keys } = context.env;
  const { computer, email } = await computers.withSecret(context.var.secretHash);
  const [chosen, doorKey] = await Promise.all([
    settings.read(computer.accountId),
    keys.doorKey(computer.id),
  ]);
  return context.json({ email, settings: chosen, doorKey }, 200);
});
