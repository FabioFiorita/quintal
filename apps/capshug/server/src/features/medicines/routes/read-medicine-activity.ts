import { medicineActivitySchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { readMedicineActivity } from "../../doses/domain.ts";
import { errorResponses, medicineParams, medicineRoutes, medicinesContext } from "./shared.ts";

const route = createRoute({
  method: "get",
  path: "/medicines/{medicineId}/activity",
  description:
    "The medicine's latest doses, refills and ended pauses, for any medicine of the account, archived ones included. Works without a subscription.",
  request: { params: medicineParams },
  responses: {
    200: {
      description:
        "Up to seven of the latest doses taken, skipped or missed, seven refills and seven ended pauses",
      content: { "application/json": { schema: medicineActivitySchema } },
    },
    400: errorResponses[400],
    401: errorResponses[401],
    404: errorResponses[404],
  },
});

export const readMedicineActivityRoute = medicineRoutes().openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  return context.json(
    await readMedicineActivity(await medicinesContext(context, "read"), medicineId),
    200,
  );
});
