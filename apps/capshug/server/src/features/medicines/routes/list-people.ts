import { peopleSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { listPeople } from "../people/domain.ts";

const route = createRoute({
  method: "get",
  path: "/people",
  responses: {
    200: {
      description: "Who the account keeps medicines for",
      content: { "application/json": { schema: peopleSchema } },
    },
    ...errors(401),
  },
});

export const listPeopleRoute = capshugRoutes("read").openapi(route, async (context) =>
  context.json(await listPeople(context.var.medicines), 200),
);
