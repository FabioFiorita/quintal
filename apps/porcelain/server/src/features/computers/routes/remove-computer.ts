import { createRoute, z } from "@hono/zod-openapi";
import { errors, personRoutes } from "../../access/routes/shared.ts";

const remove = createRoute({
  method: "delete",
  path: "/computers/{computerId}",
  description: "Ends every visit first, then deletes the tunnel. Safe to try again.",
  request: { params: z.object({ computerId: z.uuid() }) },
  responses: { 204: { description: "Gone" }, ...errors(400, 401, 404, 429, 503) },
});

export const removeComputerRoute = personRoutes().openapi(remove, async (context) => {
  const { computers } = context.env;
  const { computerId } = context.req.valid("param");
  await computers.remove(await computers.own(context.var.accountId, computerId));
  return context.body(null, 204);
});
