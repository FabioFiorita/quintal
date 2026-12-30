import { stockMovementInputSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { recordStock } from "../domain.ts";
import { errors, capshugRoutes } from "../../../http/routes.ts";
import { medicineParams, medicineResponse } from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/medicines/{medicineId}/stock",
  request: { params: medicineParams, body: jsonBody(stockMovementInputSchema) },
  responses: {
    200: medicineResponse(
      "Refill or correction added to the stock record; an uncounted medicine starts counting",
    ),
    ...errors(400, 401, 402, 404, 409, 429, 503),
  },
});

export const recordStockRoute = capshugRoutes("change").openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  const input = context.req.valid("json");
  return context.json(await recordStock(context.var.medicines, medicineId, input), 200);
});
