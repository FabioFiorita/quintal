import { updateMedicineSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { updateMedicine } from "../domain.ts";
import {
  changeAlarms,
  errorResponses,
  medicineParams,
  medicineResponse,
  medicineRoutes,
} from "./shared.ts";

const route = createRoute({
  method: "patch",
  path: "/medicines/{medicineId}",
  request: { params: medicineParams, body: jsonBody(updateMedicineSchema) },
  responses: {
    200: medicineResponse("Medicine changed; past schedule revisions are kept"),
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    409: errorResponses[409],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const updateMedicineRoute = medicineRoutes().openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  const changes = context.req.valid("json");
  return context.json(
    await changeAlarms(context, "track", medicineId, async (medicines) =>
      updateMedicine(medicines, medicineId, changes),
    ),
    200,
  );
});
