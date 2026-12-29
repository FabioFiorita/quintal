import { createRoute, z } from "@hono/zod-openapi";
import { CloudError } from "../../../errors.ts";
import { computerRoutes, errors } from "../../access/routes/shared.ts";

const check = createRoute({
  method: "get",
  path: "/computer/visits/{visitId}",
  description: "Whether the visit's browser is still signed in to the computer's own account.",
  request: { params: z.object({ visitId: z.uuid() }) },
  responses: { 204: { description: "Still open" }, ...errors(400, 401, 404) },
});

export const checkVisitRoute = computerRoutes().openapi(check, async (context) => {
  const { computers, visits, now } = context.env;
  const { secretHash } = context.var;
  if (await visits.isOpen(secretHash, context.req.valid("param").visitId, now())) {
    return context.body(null, 204);
  }
  await computers.withSecret(secretHash);
  throw new CloudError("not_found");
});
