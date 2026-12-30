import { createRoute, z } from "@hono/zod-openapi";
import { changeAlarmsOf } from "../../../http/alarms.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { deletePerson } from "../people/domain.ts";

const route = createRoute({
  method: "delete",
  path: "/people/{personId}",
  request: { params: z.object({ personId: z.uuid() }) },
  responses: {
    204: {
      description: "Person deleted for good, with their medicines, doses, stock and refills",
    },
    ...errors(400, 401, 402, 404, 429, 503),
  },
});

export const deletePersonRoute = capshugRoutes("track").openapi(route, async (context) => {
  const { personId } = context.req.valid("param");
  const { store, accountId } = context.var.medicines;
  await changeAlarmsOf(
    context,
    (since) => store.medicines(accountId, since, personId),
    async (people) => deletePerson(people, personId),
  );
  return context.body(null, 204);
});
