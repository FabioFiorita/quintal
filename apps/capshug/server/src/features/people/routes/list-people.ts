import { peopleSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { errorResponses, medicineRoutes } from "../../medicines/routes/shared.ts";
import { listPeople } from "../domain.ts";

const route = createRoute({
  method: "get",
  path: "/people",
  responses: {
    200: {
      description: "Who the account keeps medicines for",
      content: { "application/json": { schema: peopleSchema } },
    },
    401: errorResponses[401],
  },
});

export const listPeopleRoute = medicineRoutes("read").openapi(route, async (context) =>
  context.json(await listPeople(context.var.medicines), 200),
);
