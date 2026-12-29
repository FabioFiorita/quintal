import { createRoute } from "@hono/zod-openapi";
import { redeemVisitSchema, linkRequestSchema } from "@porcelain/contracts";
import { errors, personRoutes } from "../../access/routes/shared.ts";

const read = createRoute({
  method: "get",
  path: "/links/{code}",
  request: { params: redeemVisitSchema },
  responses: {
    200: {
      description: "Which computer asks",
      content: { "application/json": { schema: linkRequestSchema } },
    },
    ...errors(400, 401, 404),
  },
});

export const readLinkRoute = personRoutes().openapi(read, async (context) => {
  const { links, now } = context.env;
  return context.json(await links.request(context.req.valid("param").code, now()), 200);
});
