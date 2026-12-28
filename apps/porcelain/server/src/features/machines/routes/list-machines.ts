import { createRoute } from "@hono/zod-openapi";
import { machinesSchema } from "@porcelain/contracts";
import { accountRoutes, errors } from "../../accounts/routes/shared.ts";

const route = createRoute({
  method: "get",
  path: "/machines",
  responses: {
    200: {
      description: "The account's machines, with the addresses that answer on its own networks",
      content: { "application/json": { schema: machinesSchema } },
    },
    ...errors(401),
  },
});

export const listMachinesRoute = accountRoutes().openapi(route, async (context) =>
  context.json({ machines: await context.env.machines.list(context.var.accountId) }, 200),
);
