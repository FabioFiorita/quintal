import { createRoute } from "@hono/zod-openapi";
import { linkStartedSchema, startLinkSchema } from "@porcelain/contracts";
import { jsonBody } from "@quintal/api/server";
import { CloudError } from "../../../errors.ts";
import { errors, openRoutes } from "../../access/routes/shared.ts";

const start = createRoute({
  method: "post",
  path: "/links",
  description: "A computer asks to be linked. The person approves it in a browser.",
  request: { body: jsonBody(startLinkSchema) },
  responses: {
    200: {
      description: "The code for the address, and the secret that collects the answer",
      content: { "application/json": { schema: linkStartedSchema } },
    },
    ...errors(400, 429),
  },
});

export const startLinkRoute = openRoutes().openapi(start, async (context) => {
  const { allowAuthAttempt, links, now } = context.env;
  if (!(await allowAuthAttempt(context.req.raw))) throw new CloudError("too_many_changes");
  return context.json(await links.start(context.req.valid("json").name, now()), 200);
});
