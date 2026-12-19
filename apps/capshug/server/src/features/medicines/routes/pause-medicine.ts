import { pauseMedicineSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { pauseMedicine } from "../domain.ts";
import {
  changeAlarms,
  errorResponses,
  medicineParams,
  medicineResponse,
  medicineRoutes,
} from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/medicines/{medicineId}/pause",
  request: { params: medicineParams, body: jsonBody(pauseMedicineSchema) },
  responses: {
    200: medicineResponse("Medicine paused; pausing a paused medicine changes when it resumes"),
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    409: errorResponses[409],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const pauseMedicineRoute = medicineRoutes().openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  const { until } = context.req.valid("json");
  return context.json(
    await changeAlarms(context, "track", medicineId, async (medicines) =>
      pauseMedicine(medicines, medicineId, until),
    ),
    200,
  );
});
