import { medicinesSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { listMedicines } from "../domain.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";

const route = createRoute({
  method: "get",
  path: "/medicines",
  responses: {
    200: {
      description: "The account's medicines with their current schedules, in list order",
      content: { "application/json": { schema: medicinesSchema } },
    },
    ...errors(401),
  },
});

export const listMedicinesRoute = capshugRoutes("read").openapi(route, async (context) =>
  context.json(await listMedicines(context.var.medicines), 200),
);
