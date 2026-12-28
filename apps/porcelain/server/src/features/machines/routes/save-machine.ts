import { createRoute, z } from "@hono/zod-openapi";
import { machineSchema, saveMachineSchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { accountRoutes, errors } from "../../accounts/routes/shared.ts";

const route = createRoute({
  method: "put",
  path: "/machines/{machineId}",
  description: "Holds where a machine is, never its token.",
  request: { params: z.object({ machineId: z.uuid() }), body: jsonBody(saveMachineSchema) },
  responses: {
    200: {
      description: "The machine, seen just now",
      content: { "application/json": { schema: machineSchema } },
    },
    ...errors(400, 401, 429),
  },
});

export const saveMachineRoute = accountRoutes().openapi(route, async (context) => {
  const { machines, now } = context.env;
  const { machineId } = context.req.valid("param");
  const machine = { ...context.req.valid("json"), id: machineId, lastSeenAt: now() };
  await machines.save(context.var.accountId, machine);
  return context.json(machine, 200);
});
