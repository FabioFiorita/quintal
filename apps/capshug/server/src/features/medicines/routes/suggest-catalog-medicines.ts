import {
  apiErrorSchema,
  catalogMedicinesSchema,
  catalogSearchSchema,
  limits,
  type ApiErrorCode,
} from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { describeErrors, validatedRoutes } from "@quintal/api/server";
import { MedicinesError, suggestCatalogMedicines } from "../domain.ts";
import type { MedicinesDependencies } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/catalog/medicines",
  description:
    "Suggests medicine names from Anvisa in Brazil or RxTerms in the US while a name is typed, each with its active ingredient and catalog code. Works before signing in and without a subscription, so the first run can use it; each connection gets a limited number of searches a minute.",
  request: { query: catalogSearchSchema },
  responses: {
    200: {
      description:
        "Up to six registered medicines whose names, or words in them, start with what was typed",
      content: { "application/json": { schema: catalogMedicinesSchema } },
    },
    ...describeErrors(apiErrorSchema, {
      400: "The name is invalid",
      429: "Too many searches from this connection in the last minute (too_many_searches); the app shows no suggestions and the name can still be typed",
    }),
  },
});

export const suggestCatalogMedicinesRoute = validatedRoutes<
  { Bindings: MedicinesDependencies },
  ApiErrorCode
>().openapi(route, async (context) => {
  if (!(await context.env.allowSearch(context.req.raw))) {
    throw new MedicinesError("too_many_searches");
  }
  const { name, region } = context.req.valid("query");
  return context.json(
    await suggestCatalogMedicines(context.env.catalog, name, limits, region),
    200,
  );
});
