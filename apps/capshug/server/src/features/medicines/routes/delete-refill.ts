import { createRoute } from "@hono/zod-openapi";
import { deleteRefill } from "../domain.ts";
import {
  errorResponses,
  medicineResponse,
  medicineRoutes,
  medicinesContext,
  refillParams,
} from "./shared.ts";

const route = createRoute({
  method: "delete",
  path: "/refills/{refillId}",
  request: { params: refillParams },
  responses: {
    200: medicineResponse(
      "Refill deleted; its quantity leaves the stock, which goes below 0 if doses already used it",
    ),
    401: errorResponses[401],
    402: errorResponses[402],
    404: errorResponses[404],
    429: errorResponses[429],
    503: errorResponses[503],
  },
});

export const deleteRefillRoute = medicineRoutes().openapi(route, async (context) => {
  const { refillId } = context.req.valid("param");
  return context.json(await deleteRefill(await medicinesContext(context, "change"), refillId), 200);
});
