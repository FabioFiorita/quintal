import { personTimeZoneSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { followTimeZone } from "../../../actions/move-time-zone.ts";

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
    ...errors(400, 401),
  },
});

export const followTimeZoneRoute = capshugRoutes("read").openapi(route, async (context) => {
  const { timeZone } = context.req.valid("json");
  return context.json(await followTimeZone(context.var.medicines, timeZone), 200);
});
