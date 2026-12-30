import { pauseMedicineSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { pauseMedicine } from "../domain.ts";
import { changeAlarms } from "../../../http/alarms.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { medicineParams, medicineResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/medicines/{medicineId}/pause",
  request: { params: medicineParams, body: jsonBody(pauseMedicineSchema) },
  responses: {
    200: medicineResponse("Medicine paused; pausing a paused medicine changes when it resumes"),
    ...errors(400, 401, 402, 404, 409, 429, 503),
  },
});

export const pauseMedicineRoute = capshugRoutes("track").openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  const { until } = context.req.valid("json");
  return context.json(
    await changeAlarms(context, medicineId, async (medicines) =>
      pauseMedicine(medicines, medicineId, until),
    ),
    200,
  );
});
