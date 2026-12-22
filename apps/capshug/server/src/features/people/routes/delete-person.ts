import { createRoute, z } from "@hono/zod-openapi";
import { changeAlarmsOf, errorResponses, medicineRoutes } from "../../medicines/routes/shared.ts";
import { deletePerson } from "../domain.ts";

const route = createRoute({
  method: "delete",
  path: "/people/{personId}",
  request: { params: z.object({ personId: z.uuid() }) },
  responses: {
    204: {
      description: "Person deleted for good, with their medicines, doses, stock and refills",
    },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const deletePersonRoute = medicineRoutes("track").openapi(route, async (context) => {
  const { personId } = context.req.valid("param");
  const { store, accountId } = context.var.medicines;
  await changeAlarmsOf(
    context,
    (since) => store.medicines(accountId, since, personId),
    async (people) => deletePerson(people, personId),
  );
  return context.body(null, 204);
});
