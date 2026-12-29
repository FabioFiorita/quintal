import { createRoute } from "@hono/zod-openapi";
import { computerRoutes, errors } from "../../access/routes/shared.ts";

const unlink = createRoute({
  method: "delete",
  path: "/computer",
  responses: { 204: { description: "Not linked any more" }, ...errors(401, 503) },
});

export const unlinkSelfRoute = computerRoutes().openapi(unlink, async (context) => {
  const { computers } = context.env;
  const { computer } = await computers.withSecret(context.var.secretHash);
  await computers.remove(computer);
  return context.body(null, 204);
});
