import { medicinesSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { listMedicines } from "../domain.ts";
import { errorResponses, medicineRoutes, medicinesContext } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/medicines",
  responses: {
    200: {
      description: "The account's medicines with their current schedules, in list order",
      content: { "application/json": { schema: medicinesSchema } },
    },
    401: errorResponses[401],
  },
});

export const listMedicinesRoute = medicineRoutes().openapi(route, async (context) =>
  context.json(await listMedicines(await medicinesContext(context, "read")), 200),
);
