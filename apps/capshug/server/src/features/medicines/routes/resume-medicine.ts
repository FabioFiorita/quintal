import { createRoute } from "@hono/zod-openapi";
import { resumeMedicine } from "../domain.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { medicineParams, medicineResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/medicines/{medicineId}/resume",
  request: { params: medicineParams },
  responses: {
    200: medicineResponse("Medicine resumed; any pause ends now"),
    ...errors(400, 401, 402, 404, 409, 429, 503),
  },
});

export const resumeMedicineRoute = capshugRoutes("track").openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  return context.json(await resumeMedicine(context.var.medicines, medicineId), 200);
});
