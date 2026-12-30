import { createPersonSchema, personSchema, timeZoneHeader } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { errors, capshugRoutes, phoneTimeZone } from "../../../http/routes.ts";
import { createPerson } from "../people/domain.ts";

const route = createRoute({
  method: "post",
  path: "/people",
  request: {
    headers: phoneTimeZone,
    body: jsonBody(createPersonSchema),
  },
  responses: {
    201: {
      description: "Person added, with no medicines yet",
      content: { "application/json": { schema: personSchema } },
    },
    ...errors(400, 401, 402, 409, 429, 503),
  },
});

export const createPersonRoute = capshugRoutes("track").openapi(route, async (context) =>
  context.json(
    await createPerson(
      context.var.medicines,
      context.req.valid("json"),
      context.req.valid("header")[timeZoneHeader],
    ),
    201,
  ),
);
