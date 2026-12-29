import { createRoute } from "@hono/zod-openapi";
import { redeemVisitSchema, visitSchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { computerRoutes, errors } from "../../access/routes/shared.ts";

const enter = createRoute({
  method: "post",
  path: "/computer/visits",
  description: "Trades the code a browser brought for its visit. Works once.",
  request: { body: jsonBody(redeemVisitSchema) },
  responses: {
    200: {
      description: "The visit to ask about on every request",
      content: { "application/json": { schema: visitSchema } },
    },
    ...errors(400, 401, 404),
  },
});

export const enterVisitRoute = computerRoutes().openapi(enter, async (context) => {
  const { computers, visits, now } = context.env;
  const { computer } = await computers.withSecret(context.var.secretHash);
  const { code } = context.req.valid("json");
  return context.json(await visits.enter(computer.id, code, now()), 200);
});
