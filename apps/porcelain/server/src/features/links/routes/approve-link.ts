import { createRoute } from "@hono/zod-openapi";
import { redeemVisitSchema } from "@porcelain/contracts";
import { errors, personRoutes } from "../../access/routes/shared.ts";

const approve = createRoute({
  method: "post",
  path: "/links/{code}/approve",
  request: { params: redeemVisitSchema },
  responses: {
    204: { description: "The computer is in the account" },
    ...errors(400, 401, 403, 404, 409, 429, 503),
  },
});

export const approveLinkRoute = personRoutes().openapi(approve, async (context) => {
  const { links, now } = context.env;
  await links.approve(context.var.accountId, context.req.valid("param").code, now());
  return context.body(null, 204);
});
