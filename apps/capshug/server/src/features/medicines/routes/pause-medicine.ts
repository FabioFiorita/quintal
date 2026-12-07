import { pauseMedicineSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { pauseMedicine } from "../domain.ts";
import {
  errorResponses,
  medicineParams,
  medicineResponse,
  medicineRoutes,
  medicinesContext,
} from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/medicines/{medicineId}/pause",
  request: { params: medicineParams, body: jsonBody(pauseMedicineSchema) },
  responses: {
    200: medicineResponse(
      "Medicine paused; pausing a paused medicine changes when it resumes. Works without a subscription, so anyone can stop a medicine's reminders.",
    ),
    400: errorResponses[400],
    401: errorResponses[401],
    404: errorResponses[404],
    409: errorResponses[409],
    429: errorResponses[429],
  },
});

export const pauseMedicineRoute = medicineRoutes().openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  const { until } = context.req.valid("json");
  return context.json(
    await pauseMedicine(await medicinesContext(context, "stop"), medicineId, until),
    200,
  );
});
