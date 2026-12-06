import { catalogMedicinesSchema, catalogSearchSchema, limits } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { suggestCatalogMedicines } from "../domain.ts";
import { errorResponses, medicineRoutes, signedInAccess } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/catalog/medicines",
  description:
    "Suggests medicine names from Brazil's Anvisa catalog while a name is typed, each with its active ingredient and catalog code. Works without a subscription.",
  request: { query: catalogSearchSchema },
  responses: {
    200: {
      description:
        "Up to six registered medicines whose names, or words in them, start with what was typed",
      content: { "application/json": { schema: catalogMedicinesSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
  },
});

export const suggestCatalogMedicinesRoute = medicineRoutes().openapi(route, async (context) => {
  await signedInAccess(context, "read");
  const { name } = context.req.valid("query");
  return context.json(await suggestCatalogMedicines(context.env.catalog, name, limits), 200);
});
