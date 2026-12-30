import { editRefillSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { editRefill } from "../domain.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { medicineResponse, refillParams } from "./shared.ts";

const route = createRoute({
  method: "patch",
  path: "/refills/{refillId}",
  request: { params: refillParams, body: jsonBody(editRefillSchema) },
  responses: {
    200: medicineResponse("Refill corrected; the stock follows its new quantity"),
    ...errors(400, 401, 402, 404, 409, 429, 503),
  },
});

export const editRefillRoute = capshugRoutes("change").openapi(route, async (context) => {
  const { refillId } = context.req.valid("param");
  const changes = context.req.valid("json");
  return context.json(await editRefill(context.var.medicines, refillId, changes), 200);
});
