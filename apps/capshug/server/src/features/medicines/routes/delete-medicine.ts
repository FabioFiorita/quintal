import { createRoute } from "@hono/zod-openapi";
import { deleteMedicine } from "../domain.ts";
import { changeAlarms, errorResponses, medicineParams, medicineRoutes } from "./shared.ts";

const route = createRoute({
  method: "delete",
  path: "/medicines/{medicineId}",
  request: { params: medicineParams },
  responses: {
    204: { description: "Medicine deleted for good, with its schedules, pauses and stock record" },
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const deleteMedicineRoute = medicineRoutes().openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  await changeAlarms(context, "track", medicineId, async (medicines) =>
    deleteMedicine(medicines, medicineId),
  );
  return context.body(null, 204);
});
