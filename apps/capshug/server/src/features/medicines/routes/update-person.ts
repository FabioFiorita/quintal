import { personSchema, updatePersonSchema } from "@capshug/contracts";
import { createRoute, z } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { changeAlarmsOf } from "../../../http/alarms.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { updatePerson } from "../../../actions/move-time-zone.ts";

const route = createRoute({
  method: "patch",
  path: "/people/{personId}",
  request: { params: z.object({ personId: z.uuid() }), body: jsonBody(updatePersonSchema) },
  responses: {
    200: {
      description: "Person renamed or moved to another time zone",
      content: { "application/json": { schema: personSchema } },
    },
    ...errors(400, 401, 402, 404, 429, 503),
  },
});

export const updatePersonRoute = capshugRoutes("track").openapi(route, async (context) => {
  const { personId } = context.req.valid("param");
  const changes = context.req.valid("json");
  const { store, accountId } = context.var.medicines;
  return context.json(
    await changeAlarmsOf(
      context,
      (since) => store.medicines(accountId, since, personId),
      async (people) => updatePerson(people, personId, changes),
    ),
    200,
  );
});
