import { createRoute, z } from "@hono/zod-openapi";
import { claimedLinkSchema } from "@porcelain/contracts";
import { errors, openRoutes } from "../../access/routes/shared.ts";

const collect = createRoute({
  method: "post",
  path: "/links/collect",
  description: "Answers once with what the computer needs, after the approval.",
  request: { headers: z.object({ authorization: z.string().regex(/^Bearer [\w-]{43}$/) }) },
  responses: {
    200: {
      description: "Still waiting, or linked",
      content: { "application/json": { schema: claimedLinkSchema } },
    },
    ...errors(400, 404, 503),
  },
});

export const collectLinkRoute = openRoutes().openapi(collect, async (context) => {
  const { links, now } = context.env;
  const secret = context.req.valid("header").authorization.slice("Bearer ".length);
  return context.json(await links.collect(secret, now()), 200);
});
