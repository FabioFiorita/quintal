import { createRoute, z } from "@hono/zod-openapi";
import { accountRoutes, errors } from "../../accounts/routes/shared.ts";

const route = createRoute({
  method: "delete",
  path: "/machines/{machineId}",
  request: { params: z.object({ machineId: z.uuid() }) },
  responses: { 204: { description: "Not listed any more" }, ...errors(400, 401, 429) },
});

export const removeMachineRoute = accountRoutes().openapi(route, async (context) => {
  await context.env.machines.remove(context.var.accountId, context.req.valid("param").machineId);
  return context.body(null, 204);
});
