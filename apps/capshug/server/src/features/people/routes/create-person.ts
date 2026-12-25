import { createPersonSchema, personSchema, timeZoneHeader } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { errors, medicineRoutes, phoneTimeZone } from "../../medicines/routes/shared.ts";
import { createPerson } from "../domain.ts";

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

export const createPersonRoute = medicineRoutes("track").openapi(route, async (context) =>
  context.json(
    await createPerson(
      context.var.medicines,
      context.req.valid("json"),
      context.req.valid("header")[timeZoneHeader],
    ),
    201,
  ),
);
