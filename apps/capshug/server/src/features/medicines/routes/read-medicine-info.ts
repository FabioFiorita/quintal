import { medicineInfoSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { readMedicineInfo } from "../domain.ts";
import { errorResponses, medicineParams, medicineRoutes, medicinesContext } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/medicines/{medicineId}/info",
  description:
    "Returns a leaflet link only for Anvisa registrations. RxTerms names have no Anvisa leaflet. Works without a subscription.",
  request: { params: medicineParams },
  responses: {
    200: {
      description: "The medicine's active ingredient, catalog code and leaflet link",
      content: { "application/json": { schema: medicineInfoSchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    404: errorResponses[404],
  },
});

export const readMedicineInfoRoute = medicineRoutes().openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  return context.json(
    await readMedicineInfo(
      await medicinesContext(context, "read"),
      context.env.catalog,
      medicineId,
    ),
    200,
  );
});
