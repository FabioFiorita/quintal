import { stockMovementInputSchema } from "@capshug/contracts";
import { createRoute } from "@hono/zod-openapi";
import { jsonBody } from "@quintal/api/server";
import { recordStock } from "../domain.ts";
import {
  errorResponses,
  medicineParams,
  medicineResponse,
  medicineRoutes,
  medicinesContext,
} from "./shared.ts";

const route = createRoute({
  method: "post",
  path: "/medicines/{medicineId}/stock",
  request: { params: medicineParams, body: jsonBody(stockMovementInputSchema) },
  responses: {
    200: medicineResponse(
      "Refill or correction added to the stock record; an uncounted medicine starts counting",
    ),
    400: errorResponses[400],
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    409: errorResponses[409],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const recordStockRoute = medicineRoutes().openapi(route, async (context) => {
  const { medicineId } = context.req.valid("param");
  const input = context.req.valid("json");
  return context.json(
    await recordStock(await medicinesContext(context, "change"), medicineId, input),
    200,
  );
});
