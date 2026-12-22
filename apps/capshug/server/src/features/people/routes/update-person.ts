import { personSchema, updatePersonSchema } from "@capshug/contracts";
import { createRoute, z } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { changeAlarmsOf, errorResponses, medicineRoutes } from "../../medicines/routes/shared.ts";
import { updatePerson } from "../domain.ts";

const route = createRoute({
  method: "patch",
  path: "/people/{personId}",
  request: { params: z.object({ personId: z.uuid() }), body: jsonBody(updatePersonSchema) },
  responses: {
    200: {
      description: "Person renamed or moved to another time zone",
      content: { "application/json": { schema: personSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const updatePersonRoute = medicineRoutes("track").openapi(route, async (context) => {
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
