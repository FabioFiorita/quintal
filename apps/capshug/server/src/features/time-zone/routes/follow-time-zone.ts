import { personTimeZoneSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { errorResponses, medicineRoutes, medicinesContext } from "../../medicines/routes/shared.ts";
import { followTimeZone } from "../domain.ts";

const route = createRoute({
  method: "put",
  path: "/time-zone",
  request: { body: jsonBody(personTimeZoneSchema) },
  responses: {
    200: {
      description:
        "The person's time zone after the change. Doses not yet due move to the same wall-clock time there, unless that time has already passed, and reminders follow. Works without a subscription, so reminders keep following someone who travels.",
      content: { "application/json": { schema: personTimeZoneSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
  },
});

export const followTimeZoneRoute = medicineRoutes().openapi(route, async (context) => {
  const { timeZone } = context.req.valid("json");
  return context.json(await followTimeZone(await medicinesContext(context, "read"), timeZone), 200);
});
