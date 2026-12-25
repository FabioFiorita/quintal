import { createRoute } from "@hono/zod-openapi";
import { restoreMedicine } from "../domain.ts";
import { errors, medicineParams, medicineResponse, medicineRoutes } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/medicines/{medicineId}/restore",
  request: { params: medicineParams },
  responses: {
    200: medicineResponse("Medicine back from the archive with its schedules"),
    ...errors(400, 401, 402, 404, 429, 503),
  },
});

export const restoreMedicineRoute = medicineRoutes("add").openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  return context.json(await restoreMedicine(context.var.medicines, medicineId), 200);
});
